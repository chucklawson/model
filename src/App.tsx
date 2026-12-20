import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import RootLayout from './Pages/RootLayout/RootLayout'

import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import HomePage from './Pages/HomePage/HomePage';
import HistoricalDividends from "./Pages/HistoricalDividends/HistoricalDividends";
import Tickers from "./Pages/Tickers/Tickers";
import FlexiblePortfolio from "./Pages/FlexiblePortfolio/FlexiblePortfolio";
import Research from "./Pages/Research/Research";
import KeyMetrics from "./Pages/KeyMetrics/KeyMetrics";
import Calculators from "./Pages/Calculators/Calculators";
import Simulators from "./Pages/Simulators/Simulators";
import SettingsPage from "./Pages/Settings/Settings";
import Help from "./Pages/Help/Help";
import ErrorBoundary from "./Components/ErrorBoundary/ErrorBoundary";
import SnapshotsPage from "./Pages/Snapshots/Snapshots";
import { SnapshotProvider } from "./contexts/SnapshotContext";


function App() {


  return (
    <Authenticator>
      {({ signOut }) => {
        const router = createBrowserRouter([
          {
            path: '/',
            element: <RootLayout signOut={signOut} />,
            children: [
              {path: '/', element: <HomePage/>},
              {path: '/tickers', element: <Tickers/>},
              {path: '/portfolio', element: <FlexiblePortfolio/>},
              {path: '/research', element: <Research/>},
              {path: '/keymetrics', element: <KeyMetrics/>},
              {path: '/calculators', element: <Calculators/>},
              {path: '/simulators', element: <Simulators/>},
              {path: '/historicaldividendentries', element: <HistoricalDividends/>},
              {path: '/help', element: <Help/>},
              {path: '/settings', element: <SettingsPage/>},
              {path: '/snapshots', element: <SnapshotsPage/>},
            ]
          },
        ]);

        return (
          <SnapshotProvider>
            <ErrorBoundary>
              <div className="App">
                <RouterProvider router={router}/>
              </div>
            </ErrorBoundary>
          </SnapshotProvider>
        );
      }}
    </Authenticator>
  );
}

export default App
