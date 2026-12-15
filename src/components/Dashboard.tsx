import { useState } from 'react'
import Header from './Header'
import SearchBar from './SearchBar'
import SyncNotice from './SyncNotice'
import CompaniesCard from '../features/companies/CompaniesCard'
import DailyMathCard from '../features/math/DailyMathCard'
import CollegesCard from '../features/colleges/CollegesCard'
import AITaskCard from '../features/ai-task/AITaskCard'
import DailyCodingCard from '../features/coding/DailyCodingCard'
import NotesPanel from '../features/notes/NotesPanel'

export default function Dashboard() {
  const [notesOpen, setNotesOpen] = useState(false)

  return (
    <>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-12 sm:px-10 lg:py-16">
        <Header notesOpen={notesOpen} onToggleNotes={() => setNotesOpen((open) => !open)} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <CompaniesCard />
          <DailyMathCard />
          <CollegesCard />
        </div>

        <SearchBar />

        <AITaskCard />

        <DailyCodingCard />

        <SyncNotice />
      </main>
      <NotesPanel open={notesOpen} onClose={() => setNotesOpen(false)} />
    </>
  )
}
