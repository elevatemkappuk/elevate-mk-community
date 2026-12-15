# Elevate MK Community agent guidance

Preserve the Community application's Angular architecture, session-authenticated
API boundary, privacy controls, accessible interaction patterns and independent
repository ownership. Do not describe proposed functionality as implemented.

## Testing and CI acceptance

Authorized tests must verify meaningful behavior, establish and clean up their
own state, and avoid execution-order coupling or leaked mocks. Prefer explicit
dependency boundaries where module-level mocks are unreliable. Synchronize
asynchronous behavior deterministically; avoid arbitrary sleeps and guessed
microtask drains. Consume expected rejections through the intended error path,
and treat unhandled asynchronous errors as failures. Preserve assertions and
never skip or weaken checks to conceal a defect.

Use the repository's runtime declarations and committed dependency lockfile;
document any mismatch with CI rather than assuming parity. Start with focused
tests, add related coverage for shared behavior, and run the full suite at the
appropriate acceptance gate using risk-based repeats. Local success is not
GitHub CI acceptance: the applicable workflow
must pass against the candidate commit. For detailed commands, actual CI scope,
runtime differences and limitations, follow
[`docs/deployment.md`](docs/deployment.md#testing-and-regression-acceptance).

Do not install dependencies, access live services or run tests except as
authorized by the workspace and task-specific approvals.
