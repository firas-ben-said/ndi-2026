import './game-navigation.css'

const links = [
  { href: '#/', label: 'Carte' },
  { href: '#/escape', label: 'Cyber Escape Challenge' },
  { href: '#/game', label: 'Pingu' },
  { href: '#/detective', label: 'Data Detective' },
]

export function GameNavigation({ active }: { active: 'escape' | 'game' | 'detective' }) {
  return (
    <nav className="game-navigation" aria-label="Navigation des défis">
      {links.map(({ href, label }) => (
        <a key={href} href={href} data-pingu-exit={active === 'game' ? '' : undefined}
          aria-current={href === `#/${active}` ? 'page' : undefined}>{label}</a>
      ))}
    </nav>
  )
}
