/// <reference types="vite/client" />

declare const __BUILD_INFO__: {
  readonly revision: string;
  readonly commit: string;
  readonly branch: string;
  readonly builtAt: string;
  readonly local: boolean;
};
