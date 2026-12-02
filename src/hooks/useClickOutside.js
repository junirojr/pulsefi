import { useEffect } from 'react';

/**
 * Invokes `onClose` when clicking outside the referenced element or pressing Escape.
 */
export function useClickOutside(containerRef, isOpen, onClose) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleMouseDown = (mouseEvent) => {
      const clickedOutside =
        Boolean(containerRef.current) &&
        !containerRef.current.contains(mouseEvent.target);
      if (clickedOutside) onClose();
    };

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [containerRef, isOpen, onClose]);
}
