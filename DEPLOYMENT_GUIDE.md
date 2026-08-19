# Deployment Guide — Regnejuveler

Samme opskrift som SpaceShooter: statiske filer → GitHub → Netlify.

## 1. GitHub

Opret et repository og push koden (repoet er allerede initialiseret lokalt):

```bash
gh repo create regnejuveler --public --source . --push
```

Eller manuelt: opret et tomt repo på github.com og:

```bash
git remote add origin https://github.com/<din-bruger>/regnejuveler.git
git push -u origin main
```

> Tip: brug `gh auth login` eller en credential helper i stedet for at skrive
> tokens direkte i kommandoer — de ender ellers i shell-historikken.

## 2. Netlify

1. Log ind på [app.netlify.com](https://app.netlify.com)
2. **Add new site → Import an existing project → GitHub**
3. Vælg `regnejuveler`-repoet
4. Build command: *(tom)* — Publish directory: `.` (netlify.toml sørger for det)
5. **Deploy**

Herefter deployes automatisk ved hvert push til `main`.

## 3. Test på telefonen

Åbn `https://<dit-site>.netlify.app` på telefonen. Spillet er lavet til
portræt-format. Det kan lægges på hjemmeskærmen (Del → Føj til hjemmeskærm)
og kører så i fuld skærm.

## Bemærk

- Fremskridt (point + ædelsten) gemmes i browserens `localStorage` — det er
  pr. enhed og pr. browser. Rydder man website-data, nulstilles samlingen.
- Ingen build-step: hvad der ligger i repoet, er præcis hvad der serveres.
