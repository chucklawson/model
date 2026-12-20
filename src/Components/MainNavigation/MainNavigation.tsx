import Tab from '../Tab/Tab'
import home from '../../Images/home.png'
import statistics from '../../Images/statistics.png'
import clipboard from '../../Images/clipboard.png'
import math from '../../Images/math.ico'
import robot from '../../Images/robot.png'
import budget from '../../Images/budget.png'
import { Camera } from 'lucide-react'

interface MainNavigationProps {
  signOut?: () => void;
}

function MainNavigation({ signOut }: MainNavigationProps){

  return(
    <header>
      <div className="bg-gray-100 px-1 py-0.5 h-12 overflow-x-auto">
        <nav>
          <ul className='flex flex-nowrap justify-between items-center'>
            {/* this grouping builds menu items from the left to right on the left side of screen */}
            <div className="left flex flex-shrink-0">
              <Tab pagePath='/' tabImage = {home} tabText='Home' tabWidth='125px'/>
              <Tab pagePath='/tickers' tabImage = {robot} tabText='Tickers' tabWidth='135px'/>
              <Tab pagePath='/portfolio' tabImage = {statistics} tabText='Portfolios' tabWidth='160px'/>
              <Tab pagePath='/simulators' tabImage={robot} tabText='Engines' tabWidth='155px'/>
              <Tab pagePath='/research' tabImage = {clipboard} tabText='News' tabWidth='165px'/>
              <Tab pagePath='/keymetrics' tabImage={statistics} tabText='Key Metrics' tabWidth='190px'/>
              <Tab pagePath='/calculators' tabImage={math} tabText='Calculators' tabWidth='185px'/>
              <Tab pagePath='/historicaldividendentries' tabImage = {budget} tabText='Dividends' tabWidth='185px'/>
              <Tab pagePath='/help' tabImage={clipboard} tabText='Help' tabWidth='145px'/>
              <Tab pagePath='/settings' tabImage={clipboard} tabText='Settings' tabWidth='160px'/>
              <Tab pagePath='/snapshots' tabIcon={<Camera size={20}/>} tabText='Snapshots' tabWidth='175px'/>
            </div>

            {/* Sign out button on the right side */}
            {signOut && (
              <div className="right flex-shrink-0 mr-2">
                <button
                  onClick={signOut}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg font-semibold text-sm
                             hover:bg-red-700 transition-all shadow-md hover:shadow-lg"
                >
                  Sign Out
                </button>
              </div>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );

}
export default MainNavigation;