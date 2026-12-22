const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const TARGET_NAME = 'ExpoWidgetsTarget';
const WIDGET_NAME = 'SolarWidget';

const SOLAR_WIDGET_SWIFT = `import Foundation
import SwiftUI
import WidgetKit
internal import ExpoWidgets

// MARK: - Shared App Group Models

private struct SolarSharedConfig: Codable {
  var version: Int
  var mode: String
  var gateway: String
  var appKey: String
  var secretKey: String
  var userAccount: String?
  var userPassword: String?
  var accessToken: String
  var refreshToken: String?
  var selectedPlantId: String?
  var language: String
  var theme: String
  var powerUnit: String
}

private struct SolarSyncStatus: Codable {
  let updatedAt: String
  let source: String
  let ok: Bool
  let error: String?
  let nextRefreshAt: String?
}

private enum SolarWidgetError: LocalizedError {
  case missingConfig
  case invalidURL
  case httpError(Int, String)
  case apiError(code: String, message: String, isAuth: Bool)
  case noPlants
  case invalidResponse

  var isAuthError: Bool {
    switch self {
    case .httpError(let status, _):
      return status == 401 || status == 403
    case .apiError(_, _, let isAuth):
      return isAuth
    default:
      return false
    }
  }

  var errorDescription: String? {
    switch self {
    case .missingConfig:
      return "Widget config not synced yet"
    case .invalidURL:
      return "Invalid gateway URL"
    case .httpError(let status, let msg):
      return "HTTP \\(status): \\(msg)"
    case .apiError(let code, let message, _):
      return message.isEmpty ? "API error (\\(code))" : message
    case .noPlants:
      return "No power stations found"
    case .invalidResponse:
      return "Invalid API response"
    }
  }
}

// MARK: - App Group File & Defaults Storage

private enum SolarAppGroupStore {
  static let configFilename = "solar_widget_config.json"
  static let statusFilename = "solar_widget_sync_status.json"
  static let timelineKey = "__expo_widgets_${WIDGET_NAME}_timeline"

  static var groupIdentifier: String {
    (Bundle.main.object(forInfoDictionaryKey: "ExpoWidgetsAppGroupIdentifier") as? String)
      ?? "group.io.github.mitarknez.solar.widgets"
  }

  static var widgetsDirectoryURL: URL? {
    guard let container = FileManager.default.containerURL(
      forSecurityApplicationGroupIdentifier: groupIdentifier
    ) else {
      return nil
    }
    let dir = container.appendingPathComponent("ExpoWidgets", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }

  static func loadConfig() -> SolarSharedConfig? {
    guard let url = widgetsDirectoryURL?.appendingPathComponent(configFilename),
          let data = try? Data(contentsOf: url) else {
      return nil
    }
    return try? JSONDecoder().decode(SolarSharedConfig.self, from: data)
  }

  static func saveConfig(_ config: SolarSharedConfig) {
    guard let url = widgetsDirectoryURL?.appendingPathComponent(configFilename),
          let data = try? JSONEncoder().encode(config) else {
      return
    }
    try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
  }

  static func saveSyncStatus(ok: Bool, error: String?, nextRefresh: Date) {
    guard let url = widgetsDirectoryURL?.appendingPathComponent(statusFilename) else { return }
    let iso = ISO8601DateFormatter()
    iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let status = SolarSyncStatus(
      updatedAt: iso.string(from: Date()),
      source: "widgetkit",
      ok: ok,
      error: error,
      nextRefreshAt: iso.string(from: nextRefresh)
    )
    if let data = try? JSONEncoder().encode(status) {
      try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
  }

  static func loadLatestCachedEntry() -> (date: Date, props: [String: Any])? {
    guard let defaults = UserDefaults(suiteName: groupIdentifier),
          let timeline = defaults.array(forKey: timelineKey) as? [[String: Any]],
          let first = timeline.first,
          let props = first["props"] as? [String: Any] else {
      return nil
    }
    let timestampMs: Double
    if let intVal = first["timestamp"] as? Int {
      timestampMs = Double(intVal)
    } else if let doubleVal = first["timestamp"] as? Double {
      timestampMs = doubleVal
    } else {
      timestampMs = 0
    }
    let date = timestampMs > 0 ? Date(timeIntervalSince1970: timestampMs / 1000.0) : Date.distantPast
    return (date, props)
  }

  static func saveCachedProps(_ props: [String: Any], date: Date) {
    guard let defaults = UserDefaults(suiteName: groupIdentifier) else { return }
    let entry: [String: Any] = [
      "timestamp": Int(date.timeIntervalSince1970 * 1000.0),
      "props": props
    ]
    defaults.set([entry], forKey: timelineKey)
  }
}

// MARK: - Native iSolarCloud API Client

private enum ISolarCloudWidgetClient {
  private static let authErrorCodes: Set<String> = [
    "E00003", "E900", "E912", "E913", "E914", "10001", "10002", "10003", "401"
  ]

  private static let realtimePointsByDeviceType: [Int: [String]] = [
    1: ["1", "2", "24"],
    7: ["8018", "8019", "8020", "8021", "8022", "8030", "8031", "56000", "56001", "56002", "56003", "56004"],
    11: ["83022", "83033", "83072", "83075", "83102", "83105", "83106", "83107", "83118", "83119", "83123", "83124"],
    14: ["13001", "13002", "13003", "13009", "13119", "13126", "13141", "13142", "13143", "13150", "13174", "13199"],
    43: ["13126", "13141", "13142", "13143", "13150", "13174"]
  ]

  private static let session: URLSession = {
    let cfg = URLSessionConfiguration.ephemeral
    cfg.timeoutIntervalForRequest = 12
    cfg.timeoutIntervalForResource = 22
    cfg.waitsForConnectivity = false
    return URLSession(configuration: cfg)
  }()

  private static func baseURL(for gateway: String) -> String {
    switch gateway.lowercased() {
    case "intl": return "https://gateway.isolarcloud.com.hk"
    case "au": return "https://augateway.isolarcloud.com"
    case "cn": return "https://gateway.isolarcloud.com"
    default: return "https://gateway.isolarcloud.eu"
    }
  }

  private static func postSungrow(
    gateway: String,
    path: String,
    body: [String: Any],
    secretKey: String,
    accessToken: String?,
    authMode: String
  ) async throws -> [String: Any] {
    let resolvedPath = authMode == "openapi_v1"
      ? path.replacingOccurrences(of: "/openapi/platform/", with: "/openapi/")
      : path
    guard let url = URL(string: "\\(baseURL(for: gateway))\\(resolvedPath)") else {
      throw SolarWidgetError.invalidURL
    }

    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.setValue("application/json;charset=UTF-8", forHTTPHeaderField: "Content-Type")
    request.setValue(secretKey.trimmingCharacters(in: .whitespacesAndNewlines), forHTTPHeaderField: "x-access-key")
    request.setValue("207", forHTTPHeaderField: "sys_code")

    if let token = accessToken, !token.isEmpty {
      if authMode == "oauth2" {
        request.setValue("Bearer \\(token)", forHTTPHeaderField: "Authorization")
      } else {
        request.setValue(token, forHTTPHeaderField: "token")
      }
    }

    var payload: [String: Any] = [
      "sys_code": "207",
      "lang": "_en_US"
    ]
    for (k, v) in body {
      payload[k] = v
    }
    if let token = accessToken, !token.isEmpty, authMode == "openapi_v1", payload["token"] == nil {
      payload["token"] = token
    }

    request.httpBody = try JSONSerialization.data(withJSONObject: payload)

    let (data, response) = try await session.data(for: request)
    guard let http = response as? HTTPURLResponse else {
      throw SolarWidgetError.invalidResponse
    }
    if !(200...299).contains(http.statusCode) {
      throw SolarWidgetError.httpError(http.statusCode, HTTPURLResponse.localizedString(forStatusCode: http.statusCode))
    }

    guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
      throw SolarWidgetError.invalidResponse
    }

    let codeStr: String
    if let s = json["result_code"] as? String {
      codeStr = s
    } else if let n = json["result_code"] as? NSNumber {
      codeStr = n.stringValue
    } else {
      codeStr = ""
    }

    let resultMsg = (json["result_msg"] as? String) ?? ""
    if !codeStr.isEmpty && codeStr != "1" && codeStr != "0" && codeStr != "200" {
      let isAuth = authErrorCodes.contains(codeStr) || resultMsg.lowercased().contains("token")
      throw SolarWidgetError.apiError(code: codeStr, message: resultMsg, isAuth: isAuth)
    }

    return (json["result_data"] as? [String: Any]) ?? [:]
  }

  private static func refreshToken(for config: SolarSharedConfig) async throws -> SolarSharedConfig {
    var updated = config
    if config.mode == "openapi_v1" {
      let data = try await postSungrow(
        gateway: config.gateway,
        path: "/openapi/login",
        body: [
          "appkey": config.appKey.trimmingCharacters(in: .whitespacesAndNewlines),
          "user_account": (config.userAccount ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
          "user_password": config.userPassword ?? ""
        ],
        secretKey: config.secretKey,
        accessToken: nil,
        authMode: "openapi_v1"
      )
      let token = stringVal(data["token"]) ?? stringVal(data["access_token"]) ?? ""
      if token.isEmpty {
        throw SolarWidgetError.apiError(code: "NO_TOKEN", message: "Login returned no token", isAuth: true)
      }
      updated.accessToken = token
      SolarAppGroupStore.saveConfig(updated)
      return updated
    }

    if config.mode == "oauth2", let rt = config.refreshToken, !rt.isEmpty {
      let data = try await postSungrow(
        gateway: config.gateway,
        path: "/openapi/apiManage/refreshToken",
        body: [
          "appkey": config.appKey.trimmingCharacters(in: .whitespacesAndNewlines),
          "refresh_token": rt
        ],
        secretKey: config.secretKey,
        accessToken: nil,
        authMode: "oauth2"
      )
      let token = stringVal(data["access_token"]) ?? ""
      if !token.isEmpty {
        updated.accessToken = token
        if let newRt = stringVal(data["refresh_token"]), !newRt.isEmpty {
          updated.refreshToken = newRt
        }
        SolarAppGroupStore.saveConfig(updated)
        return updated
      }
    }

    throw SolarWidgetError.apiError(code: "EXPIRED", message: "Session expired", isAuth: true)
  }

  private static func withAutoRefresh<T>(
    config: SolarSharedConfig,
    operation: (SolarSharedConfig) async throws -> T
  ) async throws -> (T, SolarSharedConfig) {
    do {
      let res = try await operation(config)
      return (res, config)
    } catch let err as SolarWidgetError where err.isAuthError {
      let refreshed = try await refreshToken(for: config)
      let res = try await operation(refreshed)
      return (res, refreshed)
    }
  }

  static func fetchLatestProps(config initialConfig: SolarSharedConfig) async throws -> [String: Any] {
    let appKey = initialConfig.appKey.trimmingCharacters(in: .whitespacesAndNewlines)

    // 1. Fetch plant list (with automatic token refresh)
    let (plantListData, activeConfig) = try await withAutoRefresh(config: initialConfig) { cfg in
      try await postSungrow(
        gateway: cfg.gateway,
        path: "/openapi/platform/getPowerStationList",
        body: [
          "appkey": appKey,
          "curPage": 1,
          "size": 50
        ],
        secretKey: cfg.secretKey,
        accessToken: cfg.accessToken,
        authMode: cfg.mode == "oauth2" ? "oauth2" : "openapi_v1"
      )
    }

    let rawPlants = (plantListData["pageList"] as? [[String: Any]])
      ?? (plantListData["list"] as? [[String: Any]])
      ?? []
    guard !rawPlants.isEmpty else {
      throw SolarWidgetError.noPlants
    }

    let selectedPlant: [String: Any]
    if let preferredId = activeConfig.selectedPlantId, !preferredId.isEmpty,
       let match = rawPlants.first(where: { stringVal($0["ps_id"]) == preferredId }) {
      selectedPlant = match
    } else {
      selectedPlant = rawPlants[0]
    }

    let plantId = stringVal(selectedPlant["ps_id"]) ?? ""
    let plantNameFallback = stringVal(selectedPlant["ps_name"]) ?? "Solar Plant"
    let plantCurrPower = toNum(selectedPlant["curr_power"], fallback: 0)
    let plantTodayEnergy = toNum(selectedPlant["today_energy"], fallback: 0)
    let plantIncomeToday = toOptionalNum(selectedPlant["today_income"])
    let plantIncomeCurrency = readUnit(selectedPlant["total_income"])
      ?? readUnit(selectedPlant["year_income"])
      ?? readUnit(selectedPlant["today_income"])
      ?? "EUR"
    let authMode = activeConfig.mode == "oauth2" ? "oauth2" : "openapi_v1"

    // 2. Fetch detail, devices, and alarms in parallel
    async let detailTask: [String: Any] = (try? await postSungrow(
      gateway: activeConfig.gateway,
      path: "/openapi/platform/getPowerStationDetail",
      body: ["appkey": appKey, "ps_id": plantId],
      secretKey: activeConfig.secretKey,
      accessToken: activeConfig.accessToken,
      authMode: authMode
    )) ?? [:]

    async let devicesTask: [String: Any] = (try? await postSungrow(
      gateway: activeConfig.gateway,
      path: "/openapi/platform/getDeviceList",
      body: ["appkey": appKey, "ps_id": plantId, "curPage": 1, "size": 100],
      secretKey: activeConfig.secretKey,
      accessToken: activeConfig.accessToken,
      authMode: authMode
    )) ?? [:]

    async let alarmsTask: [String: Any] = (try? await postSungrow(
      gateway: activeConfig.gateway,
      path: "/openapi/platform/getFaultAlarmInfo",
      body: ["appkey": appKey, "ps_id": plantId, "curPage": 1, "size": 50],
      secretKey: activeConfig.secretKey,
      accessToken: activeConfig.accessToken,
      authMode: authMode
    )) ?? [:]

    let (detailRes, devicesRes, alarmsRes) = await (detailTask, devicesTask, alarmsTask)

    let rawDevices = (devicesRes["pageList"] as? [[String: Any]])
      ?? (devicesRes["list"] as? [[String: Any]])
      ?? []
    let rawAlarms = (alarmsRes["pageList"] as? [[String: Any]])
      ?? (alarmsRes["list"] as? [[String: Any]])
      ?? []

    // 3. Group ps_keys by device_type (including virtual plant device_type = 11)
    var keysByType: [Int: [String]] = [:]
    var hasBatteryDevice = false

    func addKey(deviceType: Int, psKey: String) {
      guard !psKey.isEmpty, realtimePointsByDeviceType[deviceType] != nil else { return }
      var list = keysByType[deviceType] ?? []
      if !list.contains(psKey) {
        list.append(psKey)
      }
      keysByType[deviceType] = list
    }

    for dev in rawDevices {
      let devTypeInt = toOptionalInt(dev["device_type"])
      let typeName = (stringVal(dev["type_name"]) ?? "").lowercased()
      if devTypeInt == 43 || devTypeInt == 13 || typeName.contains("battery") || typeName.contains("bms") {
        hasBatteryDevice = true
      }
      if let dt = devTypeInt, let psKey = stringVal(dev["ps_key"]) {
        addKey(deviceType: dt, psKey: psKey)
      }
    }

    let detailPsKey = (stringVal(detailRes["ps_key"]) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    let plantPsKey = detailPsKey.isEmpty ? "\\(plantId)_11_0_0" : detailPsKey
    addKey(deviceType: 11, psKey: plantPsKey)

    // 4. Fetch realtime device points in parallel
    var devicePointMap: [String: Double] = [:]
    await withTaskGroup(of: [String: Double].self) { group in
      for (deviceType, psKeyList) in keysByType {
        guard let pointIds = realtimePointsByDeviceType[deviceType] else { continue }
        group.addTask {
          guard let res = try? await postSungrow(
            gateway: activeConfig.gateway,
            path: "/openapi/platform/getDeviceRealTimeData",
            body: [
              "appkey": appKey,
              "device_type": deviceType,
              "ps_key_list": psKeyList,
              "point_id_list": pointIds
            ],
            secretKey: activeConfig.secretKey,
            accessToken: activeConfig.accessToken,
            authMode: authMode
          ),
          let list = res["device_point_list"] as? [[String: Any]] else {
            return [:]
          }
          var parsed: [String: Double] = [:]
          for entry in list {
            let point = (entry["device_point"] as? [String: Any]) ?? entry
            for (k, v) in point {
              if let num = toOptionalNum(v) {
                parsed[k] = num
              }
            }
          }
          return parsed
        }
      }

      for await chunk in group {
        for (k, v) in chunk {
          devicePointMap[k] = v
        }
      }
    }

    // 5. Compute live metrics (mirrors src/api/isolarcloud.ts)
    let pvPowerRaw = readFirstNum(devicePointMap, keys: ["p83033", "p24", "p13003"])
      ?? toNum(detailRes["curr_power"], fallback: plantCurrPower)
    let pvPowerW = max(0, pvPowerRaw)

    let meterPowerW = readFirstNum(devicePointMap, keys: ["p8018", "p56000", "p13009"])
    let explicitLoadW = readFirstNum(devicePointMap, keys: ["p83106", "p13119"])
    let socRaw = readFirstNum(devicePointMap, keys: ["p13141"])
    let batPowerRaw = readFirstNum(devicePointMap, keys: ["p13126"])
    let hasBattery = hasBatteryDevice || socRaw != nil
    let batteryPowerW = hasBattery ? (batPowerRaw ?? 0) : 0

    let gridPowerW: Double
    if let meter = meterPowerW {
      gridPowerW = meter
    } else if let load = explicitLoadW, !hasBattery {
      gridPowerW = load - pvPowerW
    } else {
      gridPowerW = 0
    }

    let loadPowerW: Double
    if let load = explicitLoadW {
      loadPowerW = max(0, load)
    } else {
      loadPowerW = max(0, pvPowerW + gridPowerW - batteryPowerW)
    }

    let yieldTodayKwh = readFirstKwhFromWh(devicePointMap, keys: ["p83022", "p1", "p13001"])
      ?? toNum(detailRes["today_energy"], fallback: plantTodayEnergy)
    let gridImportTodayKwh = readFirstKwhFromWh(devicePointMap, keys: ["p83102", "p8021", "p56003"])
      ?? toNum(detailRes["today_buy_energy"], fallback: 0)
    let gridExportTodayKwh = readFirstKwhFromWh(devicePointMap, keys: ["p83119", "p83072", "p8022", "p56004"])
      ?? toNum(detailRes["today_sell_energy"], fallback: 0)

    let activeAlarmCount = rawAlarms.reduce(0) { acc, item in
      let ps = toOptionalInt(item["process_status"]) ?? toOptionalInt(item["status"]) ?? 0
      return acc + ((ps == 0 || ps == 8) ? 1 : 0)
    }

    let plantStatus: String
    if activeAlarmCount > 0 {
      plantStatus = "alarm"
    } else {
      plantStatus = parsePlantStatus(
        rawStatus: detailRes["ps_status"] ?? selectedPlant["ps_status"],
        faultStatus: selectedPlant["ps_fault_status"]
      )
    }

    let plantName = stringVal(detailRes["ps_name"]) ?? plantNameFallback
    let detailCurrency = (stringVal(detailRes["param_income_unit_name"]) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    let currency = detailCurrency.isEmpty ? plantIncomeCurrency : detailCurrency

    // 6. Format SolarWidgetProps (mirrors src/widgets/types.ts)
    let isSr = activeConfig.language == "sr"
    let gridDirection: String
    if gridPowerW < -20 {
      gridDirection = "export"
    } else if gridPowerW > 20 {
      gridDirection = "import"
    } else {
      gridDirection = "idle"
    }

    let labelGrid: String
    switch gridDirection {
    case "export": labelGrid = isSr ? "Izvoz" : "Export"
    case "import": labelGrid = isSr ? "Uvoz" : "Import"
    default: labelGrid = isSr ? "Mreža" : "Grid"
    }

    let incomeFormatted: String
    if let inc = plantIncomeToday {
      incomeFormatted = formatMoney(amount: inc, currency: currency, isSr: isSr)
    } else {
      incomeFormatted = ""
    }

    let timeFormatter = DateFormatter()
    timeFormatter.dateFormat = "HH:mm"
    timeFormatter.locale = Locale(identifier: "en_US_POSIX")
    let updatedLabel = timeFormatter.string(from: Date())

    return [
      "hasData": true,
      "plantName": plantName.isEmpty ? "Solar Monitor" : plantName,
      "updatedLabel": updatedLabel,
      "status": plantStatus,
      "theme": activeConfig.theme,
      "pvPower": formatPower(watts: pvPowerW, unit: activeConfig.powerUnit),
      "loadPower": formatPower(watts: loadPowerW, unit: activeConfig.powerUnit),
      "gridPower": formatPower(watts: gridPowerW, unit: activeConfig.powerUnit),
      "pvActive": pvPowerW > 10,
      "loadActive": loadPowerW > 10,
      "gridDirection": gridDirection,
      "yieldToday": formatKwh(yieldTodayKwh),
      "exportToday": formatKwh(gridExportTodayKwh),
      "importToday": formatKwh(gridImportTodayKwh),
      "incomeToday": incomeFormatted,
      "labelSolar": isSr ? "Paneli" : "Solar",
      "labelHome": isSr ? "Kuća" : "Home",
      "labelGrid": labelGrid,
      "labelToday": isSr ? "Danas" : "Today",
      "labelExport": isSr ? "Izvoz" : "Export",
      "labelImport": isSr ? "Uvoz" : "Import",
      "labelNoData": isSr ? "Otvorite aplikaciju" : "Open app to sync",
      "activeAlarmCount": activeAlarmCount
    ]
  }

  // MARK: - Parsing & Formatting Helpers

  private static func stringVal(_ value: Any?) -> String? {
    if let s = value as? String { return s }
    if let n = value as? NSNumber { return n.stringValue }
    return nil
  }

  private static func toOptionalInt(_ value: Any?) -> Int? {
    if let n = value as? NSNumber { return n.intValue }
    if let s = value as? String { return Int(s.trimmingCharacters(in: .whitespacesAndNewlines)) }
    return nil
  }

  private static func toOptionalNum(_ value: Any?) -> Double? {
    let raw: Any?
    if let dict = value as? [String: Any], dict["value"] != nil {
      raw = dict["value"]
    } else {
      raw = value
    }
    guard let unwrapped = raw, !(unwrapped is NSNull) else { return nil }
    if let n = unwrapped as? NSNumber {
      let d = n.doubleValue
      return d.isFinite ? d : nil
    }
    if let s = unwrapped as? String {
      let cleaned = s.replacingOccurrences(of: ",", with: ".").trimmingCharacters(in: .whitespacesAndNewlines)
      if cleaned.isEmpty || cleaned == "--" { return nil }
      if let d = Double(cleaned), d.isFinite { return d }
    }
    return nil
  }

  private static func toNum(_ value: Any?, fallback: Double) -> Double {
    return toOptionalNum(value) ?? fallback
  }

  private static func readUnit(_ value: Any?) -> String? {
    guard let dict = value as? [String: Any],
          let unit = stringVal(dict["unit"])?.trimmingCharacters(in: .whitespacesAndNewlines),
          !unit.isEmpty else {
      return nil
    }
    return unit
  }

  private static func readFirstNum(_ map: [String: Double], keys: [String]) -> Double? {
    for key in keys {
      if let val = map[key], val.isFinite {
        return val
      }
    }
    return nil
  }

  private static func readFirstKwhFromWh(_ map: [String: Double], keys: [String]) -> Double? {
    guard let wh = readFirstNum(map, keys: keys) else { return nil }
    return (wh / 1000.0 * 100.0).rounded() / 100.0
  }

  private static func parsePlantStatus(rawStatus: Any?, faultStatus: Any?) -> String {
    let fault = toOptionalInt(faultStatus) ?? 0
    if fault == 1 || fault == 2 { return "alarm" }
    let s = (stringVal(rawStatus) ?? "").lowercased()
    if s == "0" || s.contains("off") { return "offline" }
    if s == "2" || s.contains("fault") || s.contains("alarm") { return "alarm" }
    if s.contains("standby") { return "standby" }
    return "normal"
  }

  private static func formatPower(watts: Double, unit: String) -> String {
    let absVal = abs(watts)
    if unit == "auto" && absVal < 1000 {
      return "\\(Int(absVal.rounded())) W"
    }
    let kw = absVal / 1000.0
    if kw >= 10 {
      return String(format: "%.1f kW", kw)
    }
    return String(format: "%.2f kW", kw)
  }

  private static func formatKwh(_ kwh: Double) -> String {
    guard kwh.isFinite else { return "0.0 kWh" }
    if kwh >= 100 {
      return String(format: "%.0f kWh", kwh)
    }
    return String(format: "%.1f kWh", kwh)
  }

  private static func formatMoney(amount: Double, currency: String, isSr: Bool) -> String {
    let trimmed = currency.trimmingCharacters(in: .whitespacesAndNewlines)
    let isIsoCode = trimmed.count == 3 && trimmed.unicodeScalars.allSatisfy { CharacterSet.letters.contains($0) }
    let nf = NumberFormatter()
    nf.locale = Locale(identifier: isSr ? "sr_Latn_RS" : "en_US")
    nf.minimumFractionDigits = 2
    nf.maximumFractionDigits = 2
    if isIsoCode {
      nf.numberStyle = .currency
      nf.currencyCode = trimmed.uppercased()
      if let formatted = nf.string(from: NSNumber(value: amount)) {
        return formatted
      }
    }
    nf.numberStyle = .decimal
    if let formatted = nf.string(from: NSNumber(value: amount)) {
      return "\\(formatted) \\(trimmed)"
    }
    return String(format: "%.2f %@", amount, trimmed)
  }
}

// MARK: - Self-Refreshing WidgetKit TimelineProvider

struct SolarWidgetTimelineEntry: TimelineEntry {
  let date: Date
  let name: String
  let props: [String: Any]?
  let entryIndex: Int?
}

struct SolarWidgetTimelineProvider: TimelineProvider {
  let name: String
  private let refreshIntervalSeconds: TimeInterval = 15 * 60
  private let recentCacheWindowSeconds: TimeInterval = 90

  func placeholder(in context: Context) -> SolarWidgetTimelineEntry {
    SolarWidgetTimelineEntry(
      date: Date(),
      name: name,
      props: WidgetsLayoutRegistry.initialProps(for: name),
      entryIndex: nil
    )
  }

  func getSnapshot(
    in context: Context,
    completion: @escaping @Sendable (SolarWidgetTimelineEntry) -> Void
  ) {
    if let cached = SolarAppGroupStore.loadLatestCachedEntry() {
      completion(SolarWidgetTimelineEntry(date: cached.date, name: name, props: cached.props, entryIndex: 0))
      return
    }
    completion(placeholder(in: context))
  }

  func getTimeline(
    in context: Context,
    completion: @escaping @Sendable (Timeline<SolarWidgetTimelineEntry>) -> Void
  ) {
    let now = Date()
    let nextRefresh = now.addingTimeInterval(refreshIntervalSeconds)
    let cached = SolarAppGroupStore.loadLatestCachedEntry()

    // If the main app just pushed a fresh snapshot (< 90s ago), render it right away
    // without a redundant network call, and schedule the next WidgetKit fetch in 15 min.
    if let cached = cached,
       (cached.props["hasData"] as? Bool) == true,
       abs(now.timeIntervalSince(cached.date)) < recentCacheWindowSeconds {
      let entry = SolarWidgetTimelineEntry(date: now, name: name, props: cached.props, entryIndex: 0)
      completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
      return
    }

    guard let config = SolarAppGroupStore.loadConfig(), config.mode != "demo" else {
      let fallbackProps = cached?.props ?? WidgetsLayoutRegistry.initialProps(for: name)
      let entry = SolarWidgetTimelineEntry(date: now, name: name, props: fallbackProps, entryIndex: 0)
      completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
      return
    }

    let widgetName = name
    Task {
      do {
        let freshProps = try await ISolarCloudWidgetClient.fetchLatestProps(config: config)
        let fetchedAt = Date()
        let next = fetchedAt.addingTimeInterval(refreshIntervalSeconds)
        SolarAppGroupStore.saveCachedProps(freshProps, date: fetchedAt)
        SolarAppGroupStore.saveSyncStatus(ok: true, error: nil, nextRefresh: next)
        let entry = SolarWidgetTimelineEntry(date: fetchedAt, name: widgetName, props: freshProps, entryIndex: 0)
        completion(Timeline(entries: [entry], policy: .after(next)))
      } catch {
        let retryAt = Date().addingTimeInterval(refreshIntervalSeconds)
        SolarAppGroupStore.saveSyncStatus(ok: false, error: error.localizedDescription, nextRefresh: retryAt)
        let fallbackProps = cached?.props ?? WidgetsLayoutRegistry.initialProps(for: widgetName)
        let entry = SolarWidgetTimelineEntry(date: Date(), name: widgetName, props: fallbackProps, entryIndex: 0)
        completion(Timeline(entries: [entry], policy: .after(retryAt)))
      }
    }
  }
}

// MARK: - Widget Entry View & Configuration

struct SolarWidgetEntryView: View {
  @Environment(\\.self) var environment
  var entry: SolarWidgetTimelineEntry

  private var widgetEnvironment: [String: Any] {
    var env: [String: Any] = getWidgetEnvironment(environment: environment)
    env["timestamp"] = Int(entry.date.timeIntervalSince1970 * 1000)
    return env
  }

  private var widgetEnvironmentString: String? {
    guard let data = try? JSONSerialization.data(withJSONObject: widgetEnvironment),
          let jsonString = String(data: data, encoding: .utf8) else {
      return nil
    }
    return jsonString
  }

  var body: some View {
    if let layout = WidgetsLayoutRegistry.layout(for: entry.name) {
      let node = evaluateLayout(layout: layout, props: entry.props, environment: widgetEnvironment)
      WidgetsDynamicView(
        name: entry.name,
        kind: .widget,
        node: node,
        entryIndex: entry.entryIndex,
        environmentString: widgetEnvironmentString
      )
    } else {
      EmptyWidgetView()
    }
  }
}

struct ${WIDGET_NAME}: Widget {
  let name: String = "${WIDGET_NAME}"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: name, provider: SolarWidgetTimelineProvider(name: name)) { entry in
      SolarWidgetEntryView(entry: entry)
    }
    .configurationDisplayName("Solar Monitor")
    .description("Trenutna proizvodnja i tok energije solarne elektrane")
    .supportedFamilies([.systemSmall, .systemMedium])
    .contentMarginsDisabled()
  }
}
`;

/**
 * Replaces the generated iOS SolarWidget.swift with a self-refreshing WidgetKit
 * TimelineProvider that fetches live iSolarCloud data directly every ~15 minutes.
 *
 * NOTE: Expo executes withDangerousMod hooks in LIFO order, so this plugin MUST
 * appear BEFORE "expo-widgets" in app.json so it runs AFTER expo-widgets creates
 * ios/ExpoWidgetsTarget/.
 */
const withSolarWidgetTimeline = (config) => {
  return withDangerousMod(config, [
    'ios',
    async (modConfig) => {
      const targetDir = path.join(modConfig.modRequest.platformProjectRoot, TARGET_NAME);
      if (fs.existsSync(targetDir)) {
        const widgetSwiftPath = path.join(targetDir, `${WIDGET_NAME}.swift`);
        fs.writeFileSync(widgetSwiftPath, SOLAR_WIDGET_SWIFT, 'utf8');
      }
      return modConfig;
    },
  ]);
};

module.exports = withSolarWidgetTimeline;
module.exports.SOLAR_WIDGET_SWIFT = SOLAR_WIDGET_SWIFT;
