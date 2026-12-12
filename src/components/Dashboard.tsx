import Header from './Header'
import SearchBar from './SearchBar'
import SyncNotice from './SyncNotice'
import CompaniesCard from '../features/companies/CompaniesCard'
import DailyMathCard from '../features/math/DailyMathCard'
import CollegesCard from '../features/colleges/CollegesCard'
import AITaskCard from '../features/ai-task/AITaskCard'

export default function Dashboard() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-12 sm:px-10 lg:py-16">
      <Header />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <CompaniesCard />
        <DailyMathCard />
        <CollegesCard />
      </div>

      <SearchBar />

      <AITaskCard />

      <SyncNotice />
    </main>
  )
}
