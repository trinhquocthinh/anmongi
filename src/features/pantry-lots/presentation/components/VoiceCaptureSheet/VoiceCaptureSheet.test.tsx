import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VoiceCaptureSheet } from ".";
import type {
  SpeechRecognitionEventLike,
  SpeechRecognitionLike,
} from "./speechRecognition";

class FakeRecognition implements SpeechRecognitionLike {
  static instances: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: SpeechRecognitionLike["onresult"] = null;
  onerror: SpeechRecognitionLike["onerror"] = null;
  onend: SpeechRecognitionLike["onend"] = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();

  constructor() {
    FakeRecognition.instances.push(this);
  }
}

function transcriptEvent(transcript: string): SpeechRecognitionEventLike {
  return { results: [{ isFinal: false, 0: { transcript } }] };
}

const props = {
  onClose: vi.fn(),
  onSwitchToManual: vi.fn(),
  onCaptured: vi.fn(),
};

beforeEach(() => {
  FakeRecognition.instances = [];
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("VoiceCaptureSheet recording lifetime", () => {
  it("aborts on close, restores focus, and reopens without old transcript, error or listening state", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const view = render(<VoiceCaptureSheet {...props} open />);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Giữ để nói" }));
    const recording = FakeRecognition.instances[0]!;
    const staleResult = recording.onresult!;
    const staleError = recording.onerror!;
    const staleEnd = recording.onend!;
    act(() => recording.onresult!(transcriptEvent("mua cà rốt")));
    expect(screen.getByText("mua cà rốt")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Đang nghe, thả tay để dừng" }),
    ).toHaveAttribute("aria-pressed", "true");

    view.rerender(<VoiceCaptureSheet {...props} open={false} />);
    expect(recording.abort).toHaveBeenCalledTimes(1);
    expect(recording.stop).not.toHaveBeenCalled();
    expect(opener).toHaveFocus();
    expect(recording.onresult).toBeNull();
    expect(recording.onerror).toBeNull();
    expect(recording.onend).toBeNull();

    view.rerender(<VoiceCaptureSheet {...props} open />);
    act(() => {
      staleResult(transcriptEvent("mua cà rốt"));
      staleError({ error: "network" });
      staleEnd();
    });
    expect(screen.queryByText("mua cà rốt")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Giữ để nói" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    fireEvent.pointerDown(screen.getByRole("button", { name: "Giữ để nói" }));
    const nextRecording = FakeRecognition.instances[1]!;
    act(() => nextRecording.onerror!({ error: "network" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    view.rerender(<VoiceCaptureSheet {...props} open={false} />);
    view.rerender(<VoiceCaptureSheet {...props} open />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    opener.remove();
  });

  it("aborts an active recording when unmounted", () => {
    const view = render(<VoiceCaptureSheet {...props} open />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Giữ để nói" }), {
      key: "Enter",
    });
    const recording = FakeRecognition.instances[0]!;
    view.unmount();
    expect(recording.abort).toHaveBeenCalledTimes(1);
    expect(recording.onresult).toBeNull();
  });
});
