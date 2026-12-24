import SeasonalProvider from "./seasonal/SeasonalProvider";
import { BrowserRouter } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import JapaneseTtsProvider from "./tts/JapaneseTtsProvider";

function App() {
  return (
    <BrowserRouter>
      <JapaneseTtsProvider>
        <SeasonalProvider>
          <MainLayout />
        </SeasonalProvider>
      </JapaneseTtsProvider>
    </BrowserRouter>
  );
}

export default App;
