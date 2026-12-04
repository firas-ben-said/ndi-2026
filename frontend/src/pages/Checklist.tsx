import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, type Equipment, type SortieCheck, type SortieIn, type Task } from '../api'
import './checklist.css'

const CATEGORY: Record<Task['category'], string> = {
  sante: 'Santé',
  materiel: 'Matériel',
  survie: 'Survie',
  camp: 'Camp',
}

// Check-list, planification, suivi: mission protocols + "can I leave camp with this pack?"
export function Checklist() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [equipment, setEquipment] = useState<Equipment[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.tasks(), api.equipment()])
      .then(([t, e]) => {
        setTasks(t)
        setEquipment(e)
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  async function complete(id: string) {
    try {
      const done = await api.completeTask(id)
      setTasks((all) => all.map((t) => (t.id === id ? done : t)))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const due = tasks.filter((t) => t.due).length
  return (
    <section className="field-checklist" lang="fr" aria-labelledby="checklist-title" aria-busy={loading}>
      <h1 id="checklist-title">Check-list</h1>
      <p><a href="#/detective">Vérifier les scans du sac avec Data Detective</a></p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      <div className="checklist-heading"><h2>Protocoles du jour</h2>{!loading && !error && <span>{due} à faire</span>}</div>
      {loading && <p role="status">Chargement des protocoles…</p>}
      {!loading && !error && tasks.length === 0 && <p className="muted">Aucun protocole pour aujourd'hui.</p>}
      <ul className="checklist-tasks">
        {tasks.map((t) => (
          <li key={t.id} className={`task ${t.due ? '' : 'done'}`}>
            <span>
              <small className="muted">{CATEGORY[t.category]}</small>
              <br />
              {t.title}
            </span>
            {t.due ? (
              <button onClick={() => complete(t.id)} aria-label={`Fait : ${t.title}`}>
                Fait
              </button>
            ) : (
              <span aria-label="terminé" role="img">✔</span>
            )}
          </li>
        ))}
      </ul>

      <SortieForm equipment={equipment} />
    </section>
  )
}

function SortieForm({ equipment }: { equipment: Equipment[] }) {
  const [form, setForm] = useState<SortieIn>({ duration_h: 4, mode: 'pied', packed: [], water_l: 3 })
  const [result, setResult] = useState<SortieCheck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(0)
  const [checking, setChecking] = useState(false)

  function change(patch: Partial<SortieIn>) {
    latest.current += 1
    setForm((current) => ({ ...current, ...patch }))
    setResult(null)
    setError(null)
    setChecking(false)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const request = ++latest.current
    setChecking(true)
    try {
      const checked = await api.checkSortie(form)
      if (request === latest.current) {
        setResult(checked)
        setError(null)
      }
    } catch (err) {
      if (request === latest.current) setError((err as Error).message)
    } finally {
      if (request === latest.current) setChecking(false)
    }
  }

  return (
    <form className="checklist-form form" onSubmit={onSubmit} aria-labelledby="sortie-title">
      <h2 id="sortie-title">Préparer une sortie</h2>
      <label>
        Durée (heures)
        <input
          type="number"
          min={0.5}
          max={96}
          step={0.5}
          value={form.duration_h}
          onChange={(e) => change({ duration_h: Number(e.target.value) })}
        />
      </label>
      <label>
        Mode
        <select value={form.mode} onChange={(e) => change({ mode: e.target.value as SortieIn['mode'] })}>
          <option value="pied">À pied</option>
          <option value="robot">Avec QrX16</option>
        </select>
      </label>
      <label>
        Eau emportée (litres)
        <input
          type="number"
          min={0}
          step={0.5}
          value={form.water_l}
          onChange={(e) => change({ water_l: Number(e.target.value) })}
        />
      </label>
      <fieldset>
        <legend>Dans le sac</legend>
        {equipment.map((item) => (
          <label key={item.id} className="inline">
            <input type="checkbox" checked={form.packed.includes(item.id)} onChange={() => change({
              packed: form.packed.includes(item.id) ? form.packed.filter((id) => id !== item.id) : [...form.packed, item.id],
            })} />
            {item.name}
            {item.battery_pct !== null && <small className="muted"> ({item.battery_pct} %)</small>}
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={checking}>{checking ? 'Vérification…' : 'Vérifier'}</button>

      {error && <p className="error">{error}</p>}
      {result && (
        <div className={`checklist-result ${result.ready ? 'ok' : 'danger'}`} aria-live="polite">
          <p className="big">{result.ready ? 'Prêt à partir' : 'Pas prêt'}</p>
          <p>
            Eau : {result.water_packed_l} / {result.water_needed_l} L · Charge : {result.total_weight_kg} /{' '}
            {result.max_weight_kg} kg
          </p>
          <ul>
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </form>
  )
}
