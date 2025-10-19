import { SystemStatus } from '../../types/server';

interface SystemStatusCardProps {
  systemStatus: SystemStatus;
}

export function SystemStatusCard({ systemStatus }: SystemStatusCardProps) {
  const getColorClasses = (color: string) => {
    switch (color) {
      case 'green':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'yellow':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case 'red':
        return 'bg-red-50 border-red-200 text-red-800';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800';
    }
  };

  return (
    <div className={`rounded-lg border-2 p-6 ${getColorClasses(systemStatus.color)}`}>
      <div className="flex items-start space-x-3">
        <span className="text-2xl font-bold">{systemStatus.icon}</span>
        <div>
          <h3 className="text-lg font-medium mb-2">AICO 全体のステータス</h3>
          <p className="whitespace-pre-line">{systemStatus.message}</p>
        </div>
      </div>
    </div>
  );
}