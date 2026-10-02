/** 開発・本番ごとの API URL 設定を検証し、本番で安全でない URL を拒否する。 */
interface LoadApiConfigOptions {
  devMode: "true" | "false";
  apiUrl?: string;
  devHost?: string;
  platform?: "ios" | "android";
  isDevice?: boolean;
  hostUri?: string;
  logger?: {
    debug: jest.Mock;
    warn: jest.Mock;
    error: jest.Mock;
  };
}

function loadApiConfig(options: LoadApiConfigOptions) {
  jest.resetModules();

  process.env.EXPO_PUBLIC_DEV_MODE = options.devMode;
  if (options.apiUrl === undefined) {
    delete process.env.EXPO_PUBLIC_API_URL;
  } else {
    process.env.EXPO_PUBLIC_API_URL = options.apiUrl;
  }

  if (options.devHost === undefined) {
    delete process.env.EXPO_PUBLIC_DEV_HOST;
  } else {
    process.env.EXPO_PUBLIC_DEV_HOST = options.devHost;
  }

  const logger =
    options.logger ??
    ({
      debug: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    } as const);

  const constantsMock = {
    expoConfig: options.hostUri ? { hostUri: options.hostUri } : {},
    manifest: undefined,
    isDevice: options.isDevice ?? false,
  };

  jest.doMock("@/utils/logger", () => ({ logger }));
  jest.doMock("react-native", () => ({
    Platform: { OS: options.platform ?? "ios" },
  }));
  jest.doMock("expo-constants", () => ({
    __esModule: true,
    default: constantsMock,
  }));

  const module = require("../../services/apiConfig") as typeof import("../../services/apiConfig");
  return { module, logger };
}

describe("services/apiConfig", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("開発モードでAPI URL未設定ならlocalhostを返す", () => {
    const { module } = loadApiConfig({
      devMode: "true",
      apiUrl: undefined,
    });

    expect(module.resolveApiUrl()).toBe("http://localhost:3000");
  });

  it("本番モードでAPI URL未設定ならエラー", () => {
    const logger = { debug: jest.fn(), warn: jest.fn(), error: jest.fn() };

    expect(() =>
      loadApiConfig({
        devMode: "false",
        apiUrl: undefined,
        logger,
      })
    ).toThrow("EXPO_PUBLIC_API_URL の設定が必須です");

    expect(logger.error).toHaveBeenCalled();
  });

  it("本番モードでlocalhost指定ならエラー", () => {
    expect(() =>
      loadApiConfig({
        devMode: "false",
        apiUrl: "http://localhost:3000",
      })
    ).toThrow("localhost を使用できません");
  });

  it("本番モードでhttp指定ならエラー", () => {
    expect(() =>
      loadApiConfig({
        devMode: "false",
        apiUrl: "http://api.example.com",
      })
    ).toThrow("HTTPS を使用する必要があります");
  });

  it("本番モードでHTTPS以外のスキームと埋め込み認証情報を拒否する", () => {
    for (const apiUrl of [
      "ftp://api.example.com",
      "https://user:password@api.example.com",
      "not-a-url",
    ]) {
      expect(() => loadApiConfig({ devMode: "false", apiUrl })).toThrow();
    }
  });

  it("本番モードでhttps指定ならそのまま返す", () => {
    const { module } = loadApiConfig({
      devMode: "false",
      apiUrl: "https://api.example.com",
    });

    expect(module.resolveApiUrl()).toBe("https://api.example.com");
  });

  it("Androidエミュレータではlocalhostを10.0.2.2に置換する", () => {
    const { module } = loadApiConfig({
      devMode: "true",
      apiUrl: "http://localhost:3000",
      platform: "android",
      isDevice: false,
    });

    expect(module.resolveApiUrl()).toBe("http://10.0.2.2:3000");
  });

  it("実機でhostUriが取れる場合はPCホストに置換する", () => {
    const { module } = loadApiConfig({
      devMode: "true",
      apiUrl: "http://localhost:3000",
      platform: "ios",
      isDevice: true,
      hostUri: "192.168.1.10:8081",
    });

    expect(module.resolveApiUrl()).toBe("http://192.168.1.10:3000");
  });

  it("実機でhostUriがない場合はEXPO_PUBLIC_DEV_HOSTを使う", () => {
    const { module } = loadApiConfig({
      devMode: "true",
      apiUrl: "http://127.0.0.1:3000",
      platform: "ios",
      isDevice: true,
      devHost: "10.1.1.20",
    });

    expect(module.resolveApiUrl()).toBe("http://10.1.1.20:3000");
  });

  it("実機でhost解決できない場合は警告して元URLを返す", () => {
    const logger = { debug: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const { module } = loadApiConfig({
      devMode: "true",
      apiUrl: "http://localhost:3000",
      platform: "ios",
      isDevice: true,
      logger,
    });

    expect(module.resolveApiUrl()).toBe("http://localhost:3000");
    expect(logger.warn).toHaveBeenCalled();
  });
});
