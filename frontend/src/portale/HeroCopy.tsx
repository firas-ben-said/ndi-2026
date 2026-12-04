import s from './HeroCopy.module.css'
import { Words } from './Words'

const LINES = ['Alone in the Namib', 'Never alone']
const HERO_TITLE = LINES.join(' ')

// Over the photo: badge and headline (bottom left), two buttons, the lead (bottom right).
export function HeroCopy() {
  return (
    <div className={s.hero} data-hero="">
      <div className={s.column}>
        <p className={s.badge} data-intro="badge">
          <span className={s.square} aria-hidden="true" />
          <span className={`t ${s.small}`}>Nuit de l'Info 2026 · 121-day mission</span>
        </p>
        <h1 className={`t ${s.headline}`} aria-label={HERO_TITLE} data-intro="headline">
          {LINES.map((line) => (
            <span key={line} className={s.line} aria-hidden="true">
              <Words text={line} className={s.word} />
            </span>
          ))}
        </h1>
      </div>
      <div className={s.buttons} data-intro="buttons">
        <a className={`${s.button} ${s.light}`} href="#/map">
          <span className={`t ${s.small}`}>Enter the cockpit</span>
        </a>
        <a className={`${s.button} ${s.outline}`} href="#/bodyhealth">
          <span className={`t ${s.strong}`}>See the demo</span>
        </a>
      </div>
      <p className={`t ${s.lead}`} data-intro="lead">
        The explorer's digital copilot: cockpit, alerts, checklists and health, to keep your head in the mission,
        even exhausted, even at 47 °C.
      </p>
    </div>
  )
}
