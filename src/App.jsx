import { useCallback, useState } from "react";
import Cursor from "./components/Cursor";
import Loader from "./components/Loader";
import Navbar from "./components/Navbar";
import { useScrollRefresh, useSmoothScroll } from "./lib/motion";
import Build from "./sections/Build";
import Explore from "./sections/Explore";
import Hero from "./sections/Hero";
import Morph from "./sections/Morph";

const App = () => {
  const [progress, setProgress] = useState(0.1);
  const [ready, setReady] = useState(false);
  useSmoothScroll(!ready);
  useScrollRefresh();

  const onProgress = useCallback((value) => setProgress((last) => Math.max(last, value)), []);
  const onDone = useCallback(() => setReady(true), []);

  return (
    <>
      {!ready && <Loader progress={progress} onDone={onDone} />}
      <Navbar />
      <main>
        <Hero onProgress={onProgress} ready={ready} />
        <Morph />
        <Explore />
        <Build />
      </main>
      <Cursor />
    </>
  );
};

export default App;
