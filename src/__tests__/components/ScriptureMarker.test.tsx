import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ScriptureMarker } from '../../components/ScriptureMarker';

describe('ScriptureMarker', () => {
  it('shows the reference and reopens the verse without triggering the caption tap', () => {
    const onOpen = vi.fn();
    const onCaptionTap = vi.fn();
    const ref = { book: 'Matthew', chapter: 5, verseStart: 3, verseEnd: 12 };
    render(
      <div onClick={onCaptionTap}>
        <ScriptureMarker scriptureRef={ref} onOpen={onOpen} />
      </div>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show verse Matthew 5:3-12' }));
    expect(onOpen).toHaveBeenCalledWith(ref);
    expect(onCaptionTap).not.toHaveBeenCalled();
  });
});
