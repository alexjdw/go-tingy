import { SampleStamp } from './SampleStamp';
import { SolvedStamp } from './SolvedStamp';

/** The stamps on a study board: a checkmark once solved, and "Sample" on a built-in puzzle. Put inside the board's box. */
export function BoardStamps({ solved, sample }: { solved: boolean; sample?: boolean }) {
  return (
    <>
      {solved ? <SolvedStamp /> : null}
      {sample ? <SampleStamp /> : null}
    </>
  );
}
