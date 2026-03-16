export {}

declare global {
  interface GameTestApi {
    runtime?: unknown
    modalRef?: { current: unknown }
  }

  interface Window {
    render_game_to_text?: () => string
    advanceTime?: (ms: number) => Promise<void>
    __game_test_api?: GameTestApi
  }
}
