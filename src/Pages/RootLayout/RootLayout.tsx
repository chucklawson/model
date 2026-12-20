import { Outlet } from "react-router-dom";
import MainNavigation from "../../Components/MainNavigation/MainNavigation";
import { useSnapshot } from "../../contexts/SnapshotContext";

interface RootLayoutProps {
  signOut?: () => void;
}

function RootLayout({ signOut }: RootLayoutProps){
  const { isSnapshotMode, activeSnapshot, setActiveSnapshot } = useSnapshot();

    return(
        <>
          <div className="bg-gray-100 h-18">
            <MainNavigation signOut={signOut}/>
          </div>
          {isSnapshotMode && activeSnapshot && (
            <div className="bg-amber-500 text-white px-4 py-2 flex items-center justify-between text-sm font-semibold">
              <span>
                Snapshot Mode: {activeSnapshot.name}
                {activeSnapshot.description && ` — ${activeSnapshot.description}`}
              </span>
              <button
                onClick={() => setActiveSnapshot(null)}
                className="bg-white text-amber-700 px-3 py-1 rounded-md text-xs font-bold hover:bg-amber-100 transition-all"
              >
                Return to Live
              </button>
            </div>
          )}
            <Outlet />
        </>
    );
}
export default RootLayout;