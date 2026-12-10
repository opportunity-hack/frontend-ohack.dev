import React, { useCallback, useState } from "react";
import { useAuthInfo, withRequiredAuthInfo } from "@propelauth/react";
import AdminPage from "../../../components/admin/AdminPage";
import ClassroomLive from "../../../components/Learn/admin/ClassroomLive";

// The teacher's live view for ohack.dev/learn: who is on, which level each
// student is working on, who needs help, and the on/off switch.
const AdminLearnPage = withRequiredAuthInfo(({ userClass }) => {
  const { accessToken } = useAuthInfo();
  const org = userClass?.getOrgByName("Opportunity Hack Org");
  const orgId = org?.orgId;
  const isAdmin = Boolean(org?.hasPermission("volunteer.admin"));
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const onSnack = useCallback(
    (message, severity = "success") => setSnackbar({ open: true, message, severity }),
    []
  );

  return (
    <AdminPage
      title="Classroom (Learn)"
      isAdmin={isAdmin}
      snackbar={snackbar}
      onSnackbarClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
    >
      {isAdmin && <ClassroomLive accessToken={accessToken} orgId={orgId} onSnack={onSnack} />}
    </AdminPage>
  );
});

export default AdminLearnPage;
