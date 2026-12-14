import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ScriptureVerseBlock } from '../../components/ScriptureVerseBlock';

describe('ScriptureVerseBlock', () => {
  it('shows the reference, translation label, and the official verse text', () => {
    render(
      <ScriptureVerseBlock
        verse={{
          reference: 'Jeremiah 29:11',
          translation: 'WEB · CEB',
          text: 'Kay nasayud ako sa mga hunahuna nga akong gihunahuna alang kaninyo...',
        }}
      />
    );
    expect(screen.getByText('Jeremiah 29:11')).toBeInTheDocument();
    expect(screen.getByText(/WEB · CEB/)).toBeInTheDocument();
    expect(screen.getByText(/Kay nasayud ako sa mga hunahuna/)).toBeInTheDocument();
  });
});
