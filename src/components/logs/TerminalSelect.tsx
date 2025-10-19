import { Terminal } from '../../types/terminal';

interface TerminalSelectProps {
  terminals: Terminal[];
  value: string;
  onChange: (value: string) => void;
}

export function TerminalSelect({ terminals, value, onChange }: TerminalSelectProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
    >
      <option value="">全ての端末</option>
      {terminals.map((terminal) => (
        <option key={terminal.id} value={terminal.id}>
          {terminal.name}
        </option>
      ))}
    </select>
  );
}