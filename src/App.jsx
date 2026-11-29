import { BrowserRouter } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import JapaneseTtsProvider from "./tts/JapaneseTtsProvider";

function App() {
  return (
    <BrowserRouter>
      <JapaneseTtsProvider>
        <MainLayout />
      </JapaneseTtsProvider>
    </BrowserRouter>
  );
}

export default App;
