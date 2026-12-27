import './door.css';

// The recess stays fixed while the slab, engraving and hardware rotate together.
export function Door({ project }: { project: { label?: string; slug?: string; finish?: string } }) {
  return (
    <span aria-hidden="true" className="portal" data-finish={project.finish || project.slug}>
      <span className="arch" />
      <span className="threshold">
        <span className="recess" />
        <span className="slab">
          <span className="door-edge" />
          <span className="painted">
            <span className="reeded-panel" />
            <span className="brass">{project.label}</span>
            <span className="rosette">
              <span className="lever" />
            </span>
            <span className="keyhole" />
          </span>
        </span>
        <span className="barrel" />
        <span className="barrel" />
        <span className="barrel" />
      </span>
      <span className="foot foot-l" />
      <span className="foot foot-r" />
    </span>
  );
}
