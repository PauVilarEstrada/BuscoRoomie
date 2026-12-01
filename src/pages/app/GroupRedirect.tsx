import { Navigate, useParams } from "react-router-dom";

export default function GroupRedirect() {
  const { groupId } = useParams<{ groupId: string }>();
  return <Navigate to={`/app/messages/g/${groupId}`} replace />;
}
