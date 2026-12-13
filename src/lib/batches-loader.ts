export async function loadBatchesWithOptionalDepartments<TBatch, TDepartment>({
  getBatches,
  getDepartments,
}: {
  getBatches: () => Promise<TBatch[]>
  getDepartments: () => Promise<TDepartment[]>
}): Promise<{ batches: TBatch[]; departments: TDepartment[]; departmentsWarning: boolean }> {
  const batches = await getBatches()

  try {
    const departments = await getDepartments()
    return { batches, departments, departmentsWarning: false }
  } catch {
    return { batches, departments: [], departmentsWarning: true }
  }
}
