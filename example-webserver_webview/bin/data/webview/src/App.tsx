// @ts-nocheck
import { useEffect, useState } from "react";
import { ChocTexture } from "./ChocTexture";
import { Box, Button, Card, Typography } from "@mui/material";

function App() {
  const [count, setCount] = useState(0);
  const [payload, setPayload] = useState<any>(null);

  useEffect(() => window.ofxChoc?.addListener("testevent", setPayload), []);

  return (
    <Box
      width="100%"
      height="calc(100vh - 16px)"
      display={"flex"}
      flexDirection={"column"}
      gap={1.5}
    >
      <Typography variant="h5" component="h1">How ofxChoc shares a texture</Typography>
      <Typography variant="body2" sx={{ maxWidth: "78ch" }}>
        openFrameworks draws the circle into an offscreen buffer. Each frame,{" "}
        <code>sendTexture("preview", _fbo.getTexture())</code> copies the pixels
        from the GPU and compresses them into a lossless PNG at level 1 for speed.
      </Typography>
      <Typography variant="body2" sx={{ maxWidth: "78ch" }}>
        The local server loads this page. The frames arrive through the ofxChoc
        JavaScript bridge as Base64 text. React’s{" "}
        <code>{'<ChocTexture name="preview" />'}</code> listens for the matching
        name, and the browser decodes each PNG into the image below.
      </Typography>
      <Box>
        <Button
          variant="outlined"
          onClick={() => {
            setCount((count) => count + 1);
            window.ofxChoc?.notifyEvent("randombg");
          }}
        >
          Randomize native background
        </Button>
      </Box>
      {payload !== null && <Card>
        <pre>{JSON.stringify(payload, null, 4)}</pre>
      </Card>}
      <Box flex={1} minHeight={160} position="relative">
        <ChocTexture name="preview" style={{ position: "absolute", inset: 0 }} />
      </Box>
    </Box>
  );
}

export default App;
