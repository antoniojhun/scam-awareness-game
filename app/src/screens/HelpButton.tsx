import { useNamespaceText } from '../i18n';
import './screens.css';

export default function HelpButton({ onOpen }: { readonly onOpen: () => void }) {
  const t = useNamespaceText('help');
  return (
    <button type="button" className="help-button" onClick={onOpen}>
      <span className="help-mark" aria-hidden="true">
        ?
      </span>
      {t('button')}
    </button>
  );
}
