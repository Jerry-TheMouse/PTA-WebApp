export default function ComingSoonPage({ title, description, phaseLabel }) {
  return (
    <div className="card">
      <span className="role-pill" style={{ marginBottom: 10 }}>
        {phaseLabel}
      </span>
      <h2 className="card-title" style={{ marginTop: 6 }}>
        {title}
      </h2>
      <p className="card-subtitle" style={{ marginBottom: 0 }}>
        {description}
      </p>
    </div>
  );
}