import Icon from './Icon';

/** Branded header used by the Insights features (Duplicate Detective, Time Machine, Team Pulse). */
export default function FeatureHero({ icon, name, tagline, tone = 'indigo', eyebrow, actions, children }) {
  return (
    <section className={`feature-hero hero-${tone}`}>
      <div className="feature-hero-main">
        <span className="feature-hero-icon">
          <Icon name={icon} size={24} />
        </span>
        <div>
          {eyebrow && <div className="feature-hero-eyebrow">{eyebrow}</div>}
          <h1>{name}</h1>
          <p>{tagline}</p>
        </div>
        {actions && <div className="feature-hero-actions">{actions}</div>}
      </div>
      {children && <div className="feature-hero-stats">{children}</div>}
    </section>
  );
}

export function HeroStat({ value, label }) {
  return (
    <div className="hero-stat">
      <span className="hero-stat-value">{value}</span>
      <span className="hero-stat-label">{label}</span>
    </div>
  );
}
