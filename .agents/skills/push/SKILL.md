---
name: push
description: >-
  Shortcut for staging, committing, and pushing changes to GitHub.
  Use when the user asks to "push", "commit and push", "commituj i pushuj",
  or invokes /push.
---

# Commit & Push

Brza procedura za commit i push izmena na GitHub.

## Koraci

1. **Proveri stanje repozitorijuma:**
   Pokreni `git status -sb` i `git diff --stat` (plus `git diff --cached --stat` ako ima već staged fajlova).
   - Ako nema nikakvih lokalnih izmena, proveri da li postoje lokalni commit-i koji nisu push-ovani (`ahead`). Ako postoje, pređi direktno na korak 4 (`git push`). Ako je sve čisto i sinhronizovano, javi korisniku i stani.

2. **Bezbednosna provera fajlova:**
   Uveri se da se ne dodaju osetljivi ili privremeni fajlovi (`.env`, `.env.local`, kredencijali, `*.jks`, `*.p8`, `*.p12`, `*.key`, `.DS_Store`, privremeni fajlovi). Ako primetiš takav fajl u untracked listi, ne dodaj ga i upozori korisnika.

3. **Stage i commit:**
   - Dodaj izmene (`git add -A` ili konkretne putanje ako postoje fajlovi koje treba preskočiti).
   - Napiši kratku i jasnu commit poruku u **Conventional Commits** formatu na engleskom, u stilu ovog repozitorijuma (`feat(scope): ...`, `fix(scope): ...`, `docs: ...`, `chore: ...`, `refactor(scope): ...`). Ako je korisnik zadao sopstvenu poruku, koristi nju.
   - Pokreni `git commit -m "<poruka>"`.

4. **Push na remote:**
   - Pokreni `git push` (ako je potreban mrežni pristup, izvrši ga van sandboxa).
   - Ako push ne uspe jer je remote ispred lokalne grane, ne radi force-push; javi korisniku stanje i predloži `git pull --rebase`.

5. **Potvrda:**
   Pokreni `git status -sb` i kratko javi korisniku: granu, kratki hash commit-a i commit poruku.
