import TaskList from '../../components/TaskList'
import { PageHeader } from '../../components/ui'

export default function TasksPage() {
  return (
    <>
      <PageHeader title="Tasks" subtitle="All work across clients. Assign each task to a team member or an AI agent." />
      <TaskList />
    </>
  )
}
