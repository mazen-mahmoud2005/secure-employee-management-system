export type DepartmentTotal = {
  department_id: string | null;
  department_name: string;
  employee_count: number;
};

export default function DepartmentChart({ totals }: { totals: DepartmentTotal[] | null }) {
  const max = Math.max(1, ...(totals ?? []).map(row => row.employee_count));

  return <section className="department-chart" aria-labelledby="department-chart-title">
    <h2 id="department-chart-title">Employees by department</h2>
    {totals === null ? <p role="status">Department totals are temporarily unavailable.</p> :
      totals.length === 0 ? <p>No employee records are available.</p> :
        <ul>{totals.map(row => <li key={row.department_id ?? 'unassigned'}>
          <div><span>{row.department_name}</span><strong>{row.employee_count.toLocaleString()}</strong></div>
          <meter min={0} max={max} value={row.employee_count} aria-label={row.department_name} />
        </li>)}</ul>}
  </section>;
}
