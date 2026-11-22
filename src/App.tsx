import { DoorGallery } from "./components/doors";

function App() {
  return (
    <div className="min-h-dvh bg-page w-full text-primary flex flex-col justify-center items-center p-16">
      <header className="w-full flex justify-between border-b py-8 px-5  border-[#ccc8ba]">
        <h1>
          <a href="/">
            Hassan's Digital Space
          </a>
        </h1>

        <nav>

        </nav>
      </header>
      <DoorGallery
        mood="day"
        style={{ background: "transparent" }}
        className="w-full"
      />
    </div>
  );
}

export default App;
