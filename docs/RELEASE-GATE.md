# Publishing BloodKit 0.1.0

The public npm package name is `@viktosou/bloodkit`. The unscoped registry package belongs to a different maintainer. The CLI command remains `bloodkit`.

Use the **bloodkit-installable-packages** artifact from the successful CI run for the release commit. Extract it and verify the tarball against SHA256SUMS before publishing. CI installs the exact candidate and runs a publish dry-run. The second tarball is a demonstration library.

After owner approval, use an npm session authorized for the viktosou scope, complete npm authentication, and run:

```sh
npm whoami
npm publish ./viktosou-bloodkit-0.1.0.tgz --access public
npm view @viktosou/bloodkit@0.1.0 dist.integrity
```

Compare the registry integrity with the value from the candidate dry-run. Making the source repository public is a separate owner decision.
