import type { UpdateStatus } from '../../shared/update';
import { useUpdate } from '../useUpdate';

function updateText(u: UpdateStatus): string {
  switch (u.state) {
    case 'unsupported':
      return 'Updates only work in the installed app.';
    case 'checking':
      return 'Checking…';
    case 'none':
      return 'This is the newest version.';
    case 'available':
      return `Version ${u.version} is available: use the Update button at the top.`;
    case 'downloading':
      return `Downloading ${u.version}… ${u.percent ?? 0}%`;
    case 'ready':
      return `Version ${u.version} is ready: use Restart to update at the top.`;
    case 'error':
      return `Update problem: ${u.message ?? 'unknown error'}`;
    default:
      return 'Looks for new versions by itself when the app starts.';
  }
}

/**
 * Version and a manual update check. The Update button in the header only appears once there is a new
 * version, so this is where you can see the app is up to date. Only inside the app window (not in a browser).
 */
export default function VersionCard() {
  const { status, bridge } = useUpdate();
  if (!status || !bridge) return null;
  return (
    <section className="card version" aria-labelledby="version-h">
      <h2 id="version-h">Version {status.current}</h2>
      <div className="version-row">
        <span className="muted" role="status">
          {updateText(status)}
        </span>
        {status.state !== 'unsupported' && (
          <button
            type="button"
            className="btn small"
            disabled={['checking', 'downloading', 'ready'].includes(status.state)}
            onClick={() => void bridge.checkUpdate()}
          >
            Check for updates
          </button>
        )}
      </div>
    </section>
  );
}
