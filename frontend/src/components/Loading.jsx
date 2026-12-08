import { Loader2 } from 'lucide-react';

const Loading = ({ label = 'Loading...', fullPage = false }) => (
  <div
    className={`loading-state ${fullPage ? 'loading-state--full' : ''}`}
    role="status"
    aria-live="polite"
  >
    <Loader2 className="spinner-icon" size={24} aria-hidden="true" />
    <span>{label}</span>
  </div>
);

export default Loading;
