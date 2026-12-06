import LiveBoard from './LiveBoard';

/*
 * The half of the login and register pages that says what Kanbify is — for
 * the visitor who arrives without an account. On phones it is the heading and
 * one paragraph under the form; from md up the board joins it.
 */
const AuthShowcase = () => {
  return (
    <section
      aria-labelledby="auth-showcase-title"
      className="bg-showcase flex flex-col overflow-hidden px-6 pt-12 pb-12 sm:px-12 md:pb-0 lg:sticky lg:top-0 lg:h-svh lg:pt-[14vh] xl:pl-16"
    >
      <h2
        id="auth-showcase-title"
        className="max-w-[15ch] text-4xl leading-[1.04] font-semibold tracking-[-0.012em] text-balance sm:text-5xl xl:text-6xl"
      >
        When a card moves, everyone sees it.
      </h2>
      <p className="text-muted-foreground mt-5 max-w-[46ch] text-base/relaxed sm:text-lg/relaxed">
        Kanbify is a Kanban board for teams. Moved cards, chat messages and new
        assignments reach everyone on the board as they happen.
      </p>

      <LiveBoard className="mt-12 hidden min-h-[22rem] grow overflow-hidden rounded-t-2xl border-b-0 md:flex lg:-mr-12 lg:rounded-tr-none lg:border-r-0" />
    </section>
  );
};

export default AuthShowcase;
