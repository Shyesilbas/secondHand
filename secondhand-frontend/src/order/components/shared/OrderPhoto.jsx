import { useState } from 'react';
import { Package } from 'lucide-react';
import { fitCloudinaryUrl } from '../../../common/utils/imageOptimizer.js';

/** The whole item photo in a square; `className` sets the size and corner radius. */
const OrderPhoto = ({ src, alt = '', size = 240, className = '' }) => {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden bg-secondary-200 ${className}`}>
      {src && !failed ? (
        <img
          src={fitCloudinaryUrl(src, { width: size, height: size })}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <Package className="h-6 w-6 text-text-tertiary" strokeWidth={1.5} aria-hidden />
      )}
    </span>
  );
};

export default OrderPhoto;
