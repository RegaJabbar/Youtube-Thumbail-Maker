import React, { useEffect, useRef } from 'react';
import { ThumbnailProject } from '../core/types';
import { preloadProjectImages, renderProjectToCanvas } from '../editor/canvasRenderer';

interface ProjectThumbPreviewProps {
  project: ThumbnailProject;
  className?: string;
  showSafeZones?: boolean;
}

export const ProjectThumbPreview: React.FC<ProjectThumbPreviewProps> = ({
  project,
  className = '',
  showSafeZones = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    const render = async () => {
      await preloadProjectImages(project);
      if (!active || !canvasRef.current) return;
      renderProjectToCanvas(canvasRef.current, project, { showSafeZones });
    };
    render();
    return () => {
      active = false;
    };
  }, [project, showSafeZones]);

  return (
    <canvas
      ref={canvasRef}
      width={project.canvasWidth}
      height={project.canvasHeight}
      className={`block w-full h-full object-contain bg-[#0B0E14] ${className}`}
      aria-label={`Preview of ${project.name}`}
    />
  );
};
