import { Action } from '../../types/action';

interface ActionContentProps {
  action: Action;
}

export function ActionContent({ action }: ActionContentProps) {
  switch (action.type) {
    case 'MEDIA':
      return <>{action.mediaFile?.name || '未設定'}</>;

    case 'CHATWORK':
    case 'EMAIL':
      return (
        <div>
          <p>送信先: {action.user ? `${action.user.lastName} ${action.user.firstName}` : '未設定'}</p>
          <p>テンプレート: {action.template?.name || '未設定'}</p>
        </div>
      );

    case 'WEBHOOK':
      return `${action.webhookUrl || '未設定'}:${action.webhookPort || '8889'}`;

    case 'URL':
      return action.linkUrl || '未設定';

    case 'MOTION':
      return `モーション ${action.motionNumber || 1}`;

    case 'EXPRESSION':
      return `表情 ${action.expressionNumber || 1}`;

    default:
      return <>未設定</>;
  }
}