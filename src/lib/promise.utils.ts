// ! For a page: stopped by its own dialog, or waiting for a database it holds, it does not answer.
export const answerWithin = async <Result>(delay: number, answer: Promise<Result>): Promise<Result | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      answer,
      new Promise<null>((resolve) => {
        timer = setTimeout(resolve, delay, null);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};
