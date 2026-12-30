import { useState, useEffect } from 'react';
import { Activity } from 'lucide-react';
import ShortMeanReversionModal from '../../Components/SimulatorModal/ShortMeanReversionModal';
import LongMeanReversionModal from '../../Components/SimulatorModal/LongMeanReversionModal';
import EmaLongSimulatorModal from '../../Components/SimulatorModal/EmaLongSimulatorModal';
import EmaShortSimulatorModal from '../../Components/SimulatorModal/EmaShortSimulatorModal';
import EmaLongShortSimulatorModal from '../../Components/SimulatorModal/EmaLongShortSimulatorModal';
import BatchShortOptimizerModal from '../../Components/SimulatorModal/BatchShortOptimizerModal';
import BatchEmaLongOptimizerModal from '../../Components/SimulatorModal/BatchEmaLongOptimizerModal';
import BatchEmaShortOptimizerModal from '../../Components/SimulatorModal/BatchEmaShortOptimizerModal';
import BatchEmaLongShortOptimizerModal from '../../Components/SimulatorModal/BatchEmaLongShortOptimizerModal';
import BatchEmaLongTradeOptimizerModal from '../../Components/SimulatorModal/BatchEmaLongTradeOptimizerModal';
import EmaLongTradeSimulatorModal from '../../Components/SimulatorModal/EmaLongTradeSimulatorModal';
import DeepRegressionModal from '../../Components/SimulatorModal/DeepRegressionModal';
import BatchDeepRegressionModal from '../../Components/SimulatorModal/BatchDeepRegressionModal';
import BuyAndHoldModal from '../../Components/SimulatorModal/BuyAndHoldModal';

function Simulators() {
  const [showShortMeanReversion, setShowShortMeanReversion] = useState(false);
  const [showLongMeanReversion, setShowLongMeanReversion] = useState(false);
  const [showEmaLong, setShowEmaLong] = useState(false);
  const [showEmaShort, setShowEmaShort] = useState(false);
  const [showEmaLongShort, setShowEmaLongShort] = useState(false);
  const [showBatchShort, setShowBatchShort] = useState(false);
  const [showBatchEmaLong, setShowBatchEmaLong] = useState(false);
  const [showBatchEmaShort, setShowBatchEmaShort] = useState(false);
  const [showBatchEmaLongShort, setShowBatchEmaLongShort] = useState(false);
  const [showBatchEmaLongTrade, setShowBatchEmaLongTrade] = useState(false);
  const [showEmaLongTrade, setShowEmaLongTrade] = useState(false);
  const [showDeepRegression, setShowDeepRegression] = useState(false);
  const [showBatchDeepRegression, setShowBatchDeepRegression] = useState(false);
  const [showBuyAndHold, setShowBuyAndHold] = useState(false);

  useEffect(() => {
    document.title = 'Simulators';
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-cyan-900 to-slate-900 p-6">
      <header className="bg-gradient-to-r from-cyan-100 to-teal-100 rounded-lg shadow-md p-6 mb-6">
        <h1 className="text-3xl font-bold text-cyan-700 flex items-center gap-3">
          <Activity size={32} />
          Trade Simulators
        </h1>
        <p className="text-slate-600 mt-2">
          Back-test strategies bar by bar with play, pause, and step controls
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">

        {/* 1. Buy & Hold */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-sky-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-sky-100 p-3 rounded-lg">
              <Activity className="text-sky-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Buy &amp; Hold</h3>
              <span className="text-xs text-sky-600 font-semibold">PORTFOLIO TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Measure the buy-and-hold return for every ticker across selected portfolios.
            $10,000 invested per ticker at first open; returns based on split-adjusted prices.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Selects tickers from your portfolios automatically</li>
            <li>• $10,000 starting equity per ticker</li>
            <li>• Accumulated portfolio equity curve over the period</li>
            <li>• Spreadsheet: start price, end price, return, P&amp;L per ticker</li>
          </ul>

          <button
            onClick={() => setShowBuyAndHold(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-sky-600 to-cyan-600 text-white
                       rounded-lg font-bold hover:from-sky-700 hover:to-cyan-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Tool
          </button>
        </div>

        {/* 2. Batch EMA Long/Trade Optimizer */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-cyan-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-cyan-100 p-3 rounded-lg">
              <Activity className="text-cyan-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Batch EMA Long/Trade Optimizer</h3>
              <span className="text-xs text-cyan-600 font-semibold">PORTFOLIO TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Long position only: sell a portion on SELL signal, reinvest proceeds on BUY signal.
            Finds the optimal EMA period per ticker across your portfolios.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Sells a configurable % of shares on SELL signal</li>
            <li>• Reinvests proceeds into additional shares on BUY signal</li>
            <li>• Never goes short — always holds a long position</li>
            <li>• Sweeps EMA periods 2–225 to maximize profit per ticker</li>
          </ul>

          <button
            onClick={() => setShowBatchEmaLongTrade(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-cyan-600 to-teal-600 text-white
                       rounded-lg font-bold hover:from-cyan-700 hover:to-teal-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Optimizer
          </button>
        </div>

        {/* 3. EMA Long/Trade Optimizer (single-ticker) */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-teal-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-teal-100 p-3 rounded-lg">
              <Activity className="text-teal-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">EMA Long/Trade Optimizer</h3>
              <span className="text-xs text-teal-600 font-semibold">STRATEGY TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Single-ticker Long/Trade simulator: sell a portion on SELL signal, reinvest proceeds
            on BUY signal. Finds the optimal EMA period then plays back bar by bar.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Optimize EMA period for a single ticker</li>
            <li>• Sells configurable % on SELL, reinvests on BUY</li>
            <li>• Never goes short — always holds a long position</li>
            <li>• Play / pause / step playback with speed control</li>
          </ul>

          <button
            onClick={() => setShowEmaLongTrade(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-teal-600 to-cyan-600 text-white
                       rounded-lg font-bold hover:from-teal-700 hover:to-cyan-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Simulator
          </button>
        </div>

        {/* 4. Batch EMA Long/Short Optimizer */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-emerald-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-emerald-100 p-3 rounded-lg">
              <Activity className="text-emerald-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Batch EMA Long/Short Optimizer</h3>
              <span className="text-xs text-emerald-600 font-semibold">PORTFOLIO TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Run the EMA Long/Short period optimizer across every ticker in selected portfolios.
            Sweeps periods 2–225 to find the best always-in period for each ticker independently.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Selects tickers from your portfolios automatically</li>
            <li>• Sweeps EMA periods 2–225 to maximize long/short profit per ticker</li>
            <li>• Spreadsheet view: LONG/SHORT/HOLD signal, best period, win rate, P&amp;L</li>
            <li>• Compare strategy return vs. ticker buy-and-hold</li>
          </ul>

          <button
            onClick={() => setShowBatchEmaLongShort(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white
                       rounded-lg font-bold hover:from-emerald-700 hover:to-teal-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Optimizer
          </button>
        </div>

        {/* 5. EMA Long/Short Optimizer (single-ticker) */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-emerald-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-emerald-100 p-3 rounded-lg">
              <Activity className="text-emerald-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">EMA Long/Short Optimizer</h3>
              <span className="text-xs text-emerald-600 font-semibold">STRATEGY TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Always in a position: go long on BUY signal, flip to short on SELL signal.
            Covers and reverses on opposite signals; holds through HOLD periods.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Flips long↔short on opposite EMA slope signal</li>
            <li>• Holds through neutral (HOLD) slope periods</li>
            <li>• Stop exits to idle — awaits next signal to re-enter</li>
            <li>• Play / pause / step playback with speed control</li>
          </ul>

          <button
            onClick={() => setShowEmaLongShort(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white
                       rounded-lg font-bold hover:from-emerald-700 hover:to-teal-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Simulator
          </button>
        </div>

        {/* 6. EMA Long Trend */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-indigo-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-indigo-100 p-3 rounded-lg">
              <Activity className="text-indigo-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">EMA Long Trend</h3>
              <span className="text-xs text-indigo-600 font-semibold">STRATEGY TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Buy when the EMA slope turns positive, sell when it turns negative.
            Uses the same EMA algorithm and period as the Portfolios chart.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• EMA slope buy/sell signals (default period 10)</li>
            <li>• Configurable slope thresholds (buy ≥ 0.5, sell ≤ −0.5)</li>
            <li>• ATR-based position sizing and stop</li>
            <li>• Play / pause / step playback with speed control</li>
          </ul>

          <button
            onClick={() => setShowEmaLong(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white
                       rounded-lg font-bold hover:from-indigo-700 hover:to-violet-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Simulator
          </button>
        </div>

        {/* 7. Batch EMA Long Optimizer */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-violet-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-violet-100 p-3 rounded-lg">
              <Activity className="text-violet-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Batch EMA Long Optimizer</h3>
              <span className="text-xs text-violet-600 font-semibold">PORTFOLIO TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Run the EMA Long Trend period optimizer across every ticker in selected portfolios.
            Sweeps periods 2–225 (step 1) to find the best EMA for each ticker independently.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Selects tickers from your portfolios automatically</li>
            <li>• Sweeps EMA periods 2–225 to maximize profit per ticker</li>
            <li>• Spreadsheet view: best period, win rate, P&amp;L, drawdown</li>
            <li>• Compare strategy return vs. ticker buy-and-hold</li>
          </ul>

          <button
            onClick={() => setShowBatchEmaLong(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 text-white
                       rounded-lg font-bold hover:from-violet-700 hover:to-indigo-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Optimizer
          </button>
        </div>

        {/* 8. EMA Short Trend */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-rose-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-rose-100 p-3 rounded-lg">
              <Activity className="text-rose-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">EMA Short Trend</h3>
              <span className="text-xs text-rose-600 font-semibold">STRATEGY TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Short when the EMA slope turns negative, cover when it turns positive.
            Mirror of the EMA Long Trend using the same slope-based algorithm.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• EMA slope short/cover signals</li>
            <li>• Stop loss placed above entry (ATR-based)</li>
            <li>• Dividends charged to short position</li>
            <li>• Play / pause / step playback with speed control</li>
          </ul>

          <button
            onClick={() => setShowEmaShort(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-rose-600 to-pink-600 text-white
                       rounded-lg font-bold hover:from-rose-700 hover:to-pink-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Simulator
          </button>
        </div>

        {/* 9. Batch EMA Short Optimizer */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-orange-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-orange-100 p-3 rounded-lg">
              <Activity className="text-orange-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Batch EMA Short Optimizer</h3>
              <span className="text-xs text-orange-600 font-semibold">PORTFOLIO TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Run the EMA Short Trend period optimizer across every ticker in selected portfolios.
            Sweeps periods 2–225 (step 1) to find the best short EMA for each ticker.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Selects tickers from your portfolios automatically</li>
            <li>• Sweeps EMA periods 2–225 to maximize short profit per ticker</li>
            <li>• Spreadsheet view: SHORT/COVER signal, best period, win rate, P&amp;L</li>
            <li>• Compare strategy return vs. ticker buy-and-hold</li>
          </ul>

          <button
            onClick={() => setShowBatchEmaShort(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-orange-600 to-rose-600 text-white
                       rounded-lg font-bold hover:from-orange-700 hover:to-rose-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Optimizer
          </button>
        </div>

        {/* 10. Deep Regression */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-purple-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-purple-100 p-3 rounded-lg">
              <Activity className="text-purple-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Deep Regression</h3>
              <span className="text-xs text-purple-600 font-semibold">STRATEGY TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Walk-forward EMA optimization: finds the historically optimal EMA period
            for each trading day, then simulates returns using those day-specific settings.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• No look-ahead bias — each day uses only past data</li>
            <li>• Mirrors real daily usage of the EMA optimizer</li>
            <li>• Day-by-day optimal period chart</li>
            <li>• Play / pause / step playback with speed control</li>
          </ul>

          <button
            onClick={() => setShowDeepRegression(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-rose-600 text-white
                       rounded-lg font-bold hover:from-purple-700 hover:to-rose-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Simulator
          </button>
        </div>

        {/* 11. Batch Deep Regression */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-fuchsia-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-fuchsia-100 p-3 rounded-lg">
              <Activity className="text-fuchsia-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Batch Deep Regression</h3>
              <span className="text-xs text-fuchsia-600 font-semibold">PORTFOLIO TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Run the Deep Regression walk-forward EMA optimizer across every ticker in
            selected portfolios. Finds the modal EMA period for each ticker independently.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Selects tickers from your portfolios automatically</li>
            <li>• Walk-forward daily EMA optimization per ticker</li>
            <li>• Modal period: most-selected across all rolling windows</li>
            <li>• Spreadsheet view: modal period, win rate, P&amp;L, drawdown</li>
          </ul>

          <button
            onClick={() => setShowBatchDeepRegression(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white
                       rounded-lg font-bold hover:from-fuchsia-700 hover:to-purple-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Optimizer
          </button>
        </div>

        {/* 12. Short Mean Reversion */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-pink-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-pink-100 p-3 rounded-lg">
              <Activity className="text-pink-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Short Mean Reversion</h3>
              <span className="text-xs text-pink-600 font-semibold">STRATEGY TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Short stocks when price breaks above Bollinger Bands with confirming
            RSI and Stochastic overbought signals. Covers at the middle band.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Bollinger Bands + RSI + Stochastic setup</li>
            <li>• ADX trend veto on trigger bar</li>
            <li>• ATR-based position sizing and stop</li>
            <li>• Play / pause / step playback with speed control</li>
          </ul>

          <button
            onClick={() => setShowShortMeanReversion(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-pink-600 to-rose-600 text-white
                       rounded-lg font-bold hover:from-pink-700 hover:to-rose-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Simulator
          </button>
        </div>

        {/* 13. Long Mean Reversion */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-teal-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-teal-100 p-3 rounded-lg">
              <Activity className="text-teal-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Long Mean Reversion</h3>
              <span className="text-xs text-teal-600 font-semibold">STRATEGY TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Buy stocks when price breaks below Bollinger Bands with confirming
            RSI and Stochastic oversold signals. Covers at the middle band.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Bollinger Bands + RSI + Stochastic setup</li>
            <li>• ADX downtrend veto on trigger bar</li>
            <li>• ATR-based position sizing and stop</li>
            <li>• Play / pause / step playback with speed control</li>
          </ul>

          <button
            onClick={() => setShowLongMeanReversion(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-teal-600 to-cyan-600 text-white
                       rounded-lg font-bold hover:from-teal-700 hover:to-cyan-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Simulator
          </button>
        </div>

        {/* 14. Batch Short Optimizer */}
        <div className="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 border-transparent hover:border-amber-500">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-amber-100 p-3 rounded-lg">
              <Activity className="text-amber-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">Batch Short Optimizer</h3>
              <span className="text-xs text-amber-600 font-semibold">PORTFOLIO TOOL</span>
            </div>
          </div>

          <p className="text-slate-600 mb-4 text-sm leading-relaxed">
            Run the Short Mean Reversion optimizer across every ticker in selected portfolios.
            Finds the best indicator combination for each ticker independently.
          </p>

          <ul className="text-xs text-slate-500 mb-6 space-y-1">
            <li>• Selects tickers from your portfolios automatically</li>
            <li>• Maximizes profit for each ticker independently</li>
            <li>• Spreadsheet view: badge, win rate, P&amp;L, drawdown</li>
            <li>• Compare strategy return vs. ticker buy-and-hold</li>
          </ul>

          <button
            onClick={() => setShowBatchShort(true)}
            className="w-full px-6 py-3 bg-gradient-to-r from-amber-600 to-orange-600 text-white
                       rounded-lg font-bold hover:from-amber-700 hover:to-orange-700
                       transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Activity size={20} />
            Launch Optimizer
          </button>
        </div>


      </div>

      {showShortMeanReversion && (
        <ShortMeanReversionModal onClose={() => setShowShortMeanReversion(false)} />
      )}
      {showLongMeanReversion && (
        <LongMeanReversionModal onClose={() => setShowLongMeanReversion(false)} />
      )}
      {showEmaLong && (
        <EmaLongSimulatorModal onClose={() => setShowEmaLong(false)} />
      )}
      {showEmaShort && (
        <EmaShortSimulatorModal onClose={() => setShowEmaShort(false)} />
      )}
      {showEmaLongShort && (
        <EmaLongShortSimulatorModal onClose={() => setShowEmaLongShort(false)} />
      )}
      {showBatchShort && (
        <BatchShortOptimizerModal onClose={() => setShowBatchShort(false)} />
      )}
      {showBatchEmaLong && (
        <BatchEmaLongOptimizerModal onClose={() => setShowBatchEmaLong(false)} />
      )}
      {showBatchEmaShort && (
        <BatchEmaShortOptimizerModal onClose={() => setShowBatchEmaShort(false)} />
      )}
      {showBatchEmaLongShort && (
        <BatchEmaLongShortOptimizerModal onClose={() => setShowBatchEmaLongShort(false)} />
      )}
      {showBatchEmaLongTrade && (
        <BatchEmaLongTradeOptimizerModal onClose={() => setShowBatchEmaLongTrade(false)} />
      )}
      {showEmaLongTrade && (
        <EmaLongTradeSimulatorModal onClose={() => setShowEmaLongTrade(false)} />
      )}
      {showDeepRegression && (
        <DeepRegressionModal onClose={() => setShowDeepRegression(false)} />
      )}
      {showBatchDeepRegression && (
        <BatchDeepRegressionModal onClose={() => setShowBatchDeepRegression(false)} />
      )}
      {showBuyAndHold && (
        <BuyAndHoldModal onClose={() => setShowBuyAndHold(false)} />
      )}
    </div>
  );
}

export default Simulators;
