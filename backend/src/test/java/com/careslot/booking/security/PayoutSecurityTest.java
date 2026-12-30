package com.careslot.booking.security;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Proves that bank details are not readable by anonymous users or customers. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({"local", "test"})
class PayoutSecurityTest {

    @Autowired
    private MockMvc mvc;

    @Test
    void anonymousUserCannotReadPayoutAccount() throws Exception {
        mvc.perform(get("/api/providers/1/payout-account"))
           .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser(roles = "CUSTOMER")
    void customerCannotReadPayoutAccount() throws Exception {
        mvc.perform(get("/api/providers/1/payout-account"))
           .andExpect(status().isForbidden());
    }
}
