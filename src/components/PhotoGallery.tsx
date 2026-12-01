import { X } from 'lucide-react';

export function PhotoGallery({
  photoIds,
  photoUrls,
  itemLabel,
  onRemove,
}: {
  photoIds?: string[];
  photoUrls: Record<string, string>;
  itemLabel: string;
  onRemove?: (photoId: string) => void;
}) {
  if (!photoIds || photoIds.length === 0) return null;

  return (
    <div className="photo-grid">
      {photoIds.map((pid) => {
        const url = photoUrls[pid];
        if (!url) return null;
        return (
          <div key={pid} className="photo-wrap">
            <img src={url} alt={`Proof for ${itemLabel}`} className="photo-thumb" />
            {onRemove && (
              <button
                type="button"
                className="photo-remove-btn"
                aria-label="Remove photo"
                onClick={() => onRemove(pid)}
              >
                <X size={12} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
