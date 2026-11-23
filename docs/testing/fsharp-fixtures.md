# F# fixtures and test data

Use this reference when constructing, changing, or reviewing setup, sample
data, shared helpers, or frame-driving code, alongside [F# testing](../fsharp-testing.md)
and [shared testing](../testing.md).

Use xUnit class fixtures for repetitive setup, constructing in the constructor
and cleaning up through `IDisposable` (`TrackingTests`, `PeopleTests`). Module
functions suit minimal setup. The
[shared mutation constraint](../../CODING_STANDARDS.md#mutable-state-and-design-necessity)
still requires framework/harness necessity and explicit isolation.

- Use stable `TestData.testPeopleAndParents`, not application seed data from
  `Initial.peopleAndParents`.
- Share recurring fixture shapes through `TestData.fs`.
- Parameterize the varying value (`dragNodeTo node x`) instead of closing over
  one entity.
- Reuse helpers such as `TestData.on year month day`, not optional dates
  reconstructed inline.

Wait for the required end state, not a fixed frame count. Bound the wait and
assert the condition was reached; see `RunnerTests.runUntilSettled`.
A fixed `for _ in 1..100 do runSystems world 0.1` can silently stop too early
when tuning changes.
