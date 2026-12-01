import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CaptionText } from '../../components/CaptionText';

describe('CaptionText', () => {
  it('shows confident captions plainly', () => {
    render(<CaptionText text="God is good" />);
    expect(screen.getByText('God is good')).toBeInTheDocument();
    expect(screen.queryByLabelText('uncertain')).not.toBeInTheDocument();
  });

  it('marks uncertain captions', () => {
    render(<CaptionText text="God is good" isUncertain />);
    expect(screen.getByLabelText('uncertain')).toHaveTextContent('?');
    expect(screen.getByTitle(/may not have heard this correctly/i)).toBeInTheDocument();
  });
});
