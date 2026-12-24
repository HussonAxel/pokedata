"""Exercise the monthly data refresh without touching Docker or production."""

import os
from pathlib import Path
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("refresh-data.sh").resolve()
SHA = "a" * 40
MOCK = '''#!/usr/bin/env python3
import os, pathlib, sys
name = pathlib.Path(sys.argv[0]).name
args = " ".join(sys.argv[1:])
with open(os.environ["CALLS"], "a") as log:
    log.write(name + " " + args + "\\n")
fail = os.environ["FAIL"]
if fail and fail in args:
    sys.exit(1)
if name == "curl":
    print("Pikachu Smogon")
'''


class DataRefresh(unittest.TestCase):
    def run_case(self, fail="", sha=SHA):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            state = root / "state"
            state.mkdir()
            (state / "production.env").write_text("TEST=1\n")
            (state / "deployed-sha").write_text(sha + "\n")
            binary = root / "bin"
            binary.mkdir()
            mock = binary / "mock"
            mock.write_text(MOCK)
            mock.chmod(0o700)
            for name in ("docker", "curl"):
                (binary / name).symlink_to(mock)
            calls = root / "calls"
            calls.touch()
            environment = dict(os.environ, PATH=f"{binary}:{os.environ['PATH']}",
                               POKEDATA_DEPLOY_DIR=str(state), CALLS=str(calls),
                               POKEDATA_SMOKE_ATTEMPTS="1", FAIL=fail)
            result = subprocess.run(["bash", str(SCRIPT)], env=environment,
                                    capture_output=True, text=True)
            backups = list((state / "backups").glob("*-refresh.sql.gz"))
            return result.returncode, calls.read_text(), len(backups)

    def test_backs_up_then_loads_catalogue_before_strategy(self):
        code, log, backups = self.run_case()
        self.assertEqual(code, 0)
        self.assertEqual(backups, 1)
        self.assertLess(log.index("pg_dump"), log.index("ingest:fetch"))
        self.assertLess(log.index("ingest:transform"), log.index("ingest:strategy"))
        self.assertLess(log.index("ingest:strategy"), log.index("restart web"))
        self.assertIn(f"releases/{SHA}/docker-compose.prod.yml", log)

    def test_failed_backup_changes_nothing(self):
        code, log, backups = self.run_case(fail="pg_dump")
        self.assertNotEqual(code, 0)
        self.assertNotIn("ingest:", log)
        self.assertEqual(backups, 0)

    def test_one_source_failing_does_not_block_the_other(self):
        code, log, _ = self.run_case(fail="ingest:fetch")
        self.assertNotEqual(code, 0)
        self.assertIn("ingest:strategy", log)
        self.assertIn("restart web", log)

    def test_broken_page_is_reported(self):
        code, _, _ = self.run_case(fail="/strategie/formats")
        self.assertNotEqual(code, 0)

    def test_invalid_release_never_touches_docker(self):
        code, log, _ = self.run_case(sha="not-a-sha")
        self.assertNotEqual(code, 0)
        self.assertNotIn("docker ", log)


if __name__ == "__main__":
    unittest.main()
