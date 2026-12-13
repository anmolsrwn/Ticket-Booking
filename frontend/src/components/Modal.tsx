import { useEffect, useId, type ReactNode } from 'react';

interface ModalProps {
  title: string;
  onClose(): void;
  children: ReactNode;
}

/** Accessible dialog shell: labelled by its title, closes on Escape or a click outside. Full width sheet on phones. */
export function Modal({ title, onClose, children }: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="surface max-h-[90vh] w-full overflow-y-auto rounded-t-3xl sm:max-w-md sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6">
          <h2 id={titleId} className="text-2xl font-semibold">
            {title}
          </h2>
          {children}
        </div>
      </div>
    </div>
  );
}
