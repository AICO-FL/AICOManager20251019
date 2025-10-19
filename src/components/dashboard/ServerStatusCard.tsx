import { ServerStatus } from '../../types/server';

interface ServerStatusCardProps {
  servers: ServerStatus[];
}

export function ServerStatusCard({ servers }: ServerStatusCardProps) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-medium text-gray-900 mb-4">サーバー接続ステータス</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {servers.map((server) => (
          <div key={server.id} className="flex items-center space-x-3">
            <div className={`w-3 h-3 rounded-full ${
              server.status === 'online' ? 'bg-green-500' : 'bg-red-500'
            }`} />
            <div>
              <p className="text-sm font-medium text-gray-900">{server.name}</p>
              <p className={`text-xs ${
                server.status === 'online' ? 'text-green-600' : 'text-red-600'
              }`}>
                {server.status === 'online' ? '正常' : 'ダウン中'}
              </p>
              {server.statusDetails && (
                <p className="text-xs text-gray-500 mt-1">
                  {server.statusDetails}
                </p>
              )}
              {server.lastChecked && (
                <p className="text-xs text-gray-400 mt-1">
                  最終確認: {new Date(server.lastChecked).toLocaleTimeString('ja-JP')}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}