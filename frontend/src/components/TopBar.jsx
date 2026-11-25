import { BrandIcon } from './Icons';

export function TopBar({ children }) {
  return (
    <header className="top-bar">
      <div className="brand">
        <BrandIcon />
        <span>MONSAKUN</span>
      </div>
      <div className="top-bar-actions">{children}</div>
    </header>
  );
}
