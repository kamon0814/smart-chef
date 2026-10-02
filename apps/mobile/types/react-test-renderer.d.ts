/** react-test-renderer のテストで使う型を補う。 */
declare module "react-test-renderer" {
  namespace TestRenderer {
    interface ReactTestRenderer {
      toJSON: () => any;
      update: (element: any) => void;
      unmount: () => void;
      root: any;
    }
  }

  const TestRenderer: {
    create: (...args: any[]) => TestRenderer.ReactTestRenderer;
  };

  export default TestRenderer;
  export const act: any;
}
