export function getRoleAssignmentErrorMessage(
  code: string | undefined,
  serverMessage: string,
): string {
  if (serverMessage.trim()) return serverMessage

  if (code === 'last_org_admin') {
    return 'The last active OrganizationAdmin must keep that role.'
  }

  if (code === 'right_denied') {
    return 'You do not have the right required to change this user\'s role.'
  }

  return 'Failed to update the user role.'
}
