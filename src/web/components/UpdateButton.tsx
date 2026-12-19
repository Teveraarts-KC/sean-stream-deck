import { useUpdate } from '../useUpdate';

/** Shows up in the header only when there is something to do: a new version, a download, or a restart. */
export default function UpdateButton() {
  const { status, bridge } = useUpdate();
  if (!status || !bridge || !status.version) return null;

  if (status.state === 'available') {
    return (
      <button type="button" className="btn accent small" onClick={() => void bridge.downloadUpdate()} title="Download the new version">
        Update to {status.version}
      </button>
    );
  }
  if (status.state === 'downloading') {
    return (
      <button type="button" className="btn small" disabled role="status">
        Downloading… {status.percent ?? 0}%
      </button>
    );
  }
  if (status.state === 'ready') {
    return (
      <button type="button" className="btn accent small" onClick={() => void bridge.installUpdate()} title="Closes the app, installs the update and opens it again">
        Restart to update
      </button>
    );
  }
  if (status.state === 'error') {
    return (
      <button type="button" className="btn small danger" onClick={() => void bridge.downloadUpdate()} title={status.message}>
        Update failed · try again
      </button>
    );
  }
  return null;
}
